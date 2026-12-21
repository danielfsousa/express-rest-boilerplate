--------------------------- MODULE OrderSettlement ---------------------------
EXTENDS Integers, FiniteSets

(*
  Formal specification for Order Checkout, Stripe Webhook Settlement, and
  Merchant Status Transitions in typescript-blueprint.

  Code mapped by this model (sync commit: 45d91ca):
  - apps/api/src/features/orders/orders.domain.ts   (transitionOrderState, ORDER_TRANSITIONS)
  - apps/api/src/features/orders/orders.service.ts  (createOrderForStore, settlePaidOrder, updateOrderStatusForStore)
  - packages/db/src/repositories/books.ts           (BooksRepository.decrementPublishedStock, incrementStock)
  - packages/db/src/repositories/orders.ts          (OrdersRepository.findWithCustomerById, updateStatus)

  Plain-language promises checked exhaustively by EveryState:
  1. NoOversell: available book stock never drops below zero across concurrent checkouts.
  2. IdempotentSettlement: each order settles at most once (paidCount[o] <= 1),
     even when Stripe webhooks are delivered concurrently or retried.
  3. StockConservation: available stock plus units held by non-cancelled orders
     (pending_payment, paid, fulfilled, refunded) always equals InitialStock.
*)

CONSTANTS
  InitialStock,
  Orders,
  Workers,
  CompareAndSwap

VARIABLES
  stock,
  status,
  paidCount,
  workerState

vars == <<stock, status, paidCount, workerState>>

Statuses == {"none", "pending_payment", "paid", "fulfilled", "cancelled", "refunded"}
MerchantTargets == {"fulfilled", "cancelled", "refunded"}

IdleWorker == [phase |-> "idle", order |-> "none", readStatus |-> "none", target |-> "none", restoreStock |-> FALSE]

CanTransition(from, to) ==
  \/ (from = "pending_payment" /\ to \in {"paid", "cancelled"})
  \/ (from = "paid" /\ to \in {"fulfilled", "cancelled", "refunded"})
  \/ (from = "fulfilled" /\ to = "refunded")

ShouldRestoreStock(from, to) ==
  from \in {"pending_payment", "paid"} /\ to = "cancelled"

TypeOK ==
  /\ stock \in 0..(InitialStock + Cardinality(Workers))
  /\ status \in [Orders -> Statuses]
  /\ paidCount \in [Orders -> 0..Cardinality(Workers)]

Init ==
  /\ stock = InitialStock
  /\ status = [o \in Orders |-> "none"]
  /\ paidCount = [o \in Orders |-> 0]
  /\ workerState = [w \in Workers |-> IdleWorker]

\* Models createOrderForStore -> reserveStockAndInsertOrder -> BooksRepository.decrementPublishedStock:
\* Single atomic SQL UPDATE books SET stock = stock - qty WHERE ... AND stock >= qty.
CreateOrder(o) ==
  /\ status[o] = "none"
  /\ stock >= 1
  /\ stock' = stock - 1
  /\ status' = [status EXCEPT ![o] = "pending_payment"]
  /\ UNCHANGED <<paidCount, workerState>>

\* Models settlePaidOrder Step 1: plain SELECT via OrdersRepository.findWithCustomerById
\* (no FOR UPDATE) followed by transitionOrderState(previousStatus, "paid").
BeginSettleWebhook(w, o) ==
  /\ workerState[w].phase = "idle"
  /\ CanTransition(status[o], "paid")
  /\ workerState' = [workerState EXCEPT ![w] = [
       phase |-> "settling",
       order |-> o,
       readStatus |-> status[o],
       target |-> "paid",
       restoreStock |-> FALSE
     ]]
  /\ UNCHANGED <<stock, status, paidCount>>

\* Models settlePaidOrder Step 2: OrdersRepository.updateStatus(orderId, "paid")
\* + enqueue ORDER_RECEIPT / emit order.status_changed.
\* When CompareAndSwap = FALSE (current code), updateStatus does not check WHERE status = readStatus.
CommitSettleWebhook(w) ==
  /\ workerState[w].phase = "settling"
  /\ LET o == workerState[w].order
         prev == workerState[w].readStatus
     IN /\ IF CompareAndSwap THEN status[o] = prev ELSE TRUE
        /\ status' = [status EXCEPT ![o] = "paid"]
        /\ paidCount' = [paidCount EXCEPT ![o] = @ + 1]
        /\ workerState' = [workerState EXCEPT ![w] = IdleWorker]
        /\ UNCHANGED stock

\* Models updateOrderStatusForStore Step 1: plain SELECT via OrdersRepository.findWithCustomerById
\* (no FOR UPDATE) followed by transitionOrderState(prevStatus, nextStatus).
BeginStatusUpdate(w, o, target) ==
  /\ workerState[w].phase = "idle"
  /\ target \in MerchantTargets
  /\ CanTransition(status[o], target)
  /\ workerState' = [workerState EXCEPT ![w] = [
       phase |-> "updating",
       order |-> o,
       readStatus |-> status[o],
       target |-> target,
       restoreStock |-> ShouldRestoreStock(status[o], target)
     ]]
  /\ UNCHANGED <<stock, status, paidCount>>

\* Models updateOrderStatusForStore Step 2: OrdersRepository.updateStatus(orderId, target)
\* + BooksRepository.incrementStock when transition.restoreStock is true.
\* When CompareAndSwap = FALSE (current code), updateStatus does not check WHERE status = readStatus.
CommitStatusUpdate(w) ==
  /\ workerState[w].phase = "updating"
  /\ LET o == workerState[w].order
         prev == workerState[w].readStatus
         target == workerState[w].target
         restore == workerState[w].restoreStock
     IN /\ IF CompareAndSwap THEN status[o] = prev ELSE TRUE
        /\ status' = [status EXCEPT ![o] = target]
        /\ stock' = IF restore THEN stock + 1 ELSE stock
        /\ workerState' = [workerState EXCEPT ![w] = IdleWorker]
        /\ UNCHANGED paidCount

Next ==
  \/ \E o \in Orders : CreateOrder(o)
  \/ \E w \in Workers, o \in Orders : BeginSettleWebhook(w, o)
  \/ \E w \in Workers : CommitSettleWebhook(w)
  \/ \E w \in Workers, o \in Orders, t \in MerchantTargets : BeginStatusUpdate(w, o, t)
  \/ \E w \in Workers : CommitStatusUpdate(w)

Spec == Init /\ [][Next]_vars

NoOversell == stock >= 0

IdempotentSettlement ==
  \A o \in Orders : paidCount[o] <= 1

StockConservation ==
  stock + Cardinality({o \in Orders : status[o] \in {"pending_payment", "paid", "fulfilled", "refunded"}}) = InitialStock

=============================================================================
