import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import { BoardTransferContacts } from "./transfer-contacts";

/** Scene movement owns contact; changed feedback batches can join an ongoing pose. */
export function useBoardArrival(id: string, reduced = false) {
  const contacts = useContext(BoardTransferContacts);
  const current = useRef(contacts);
  current.current = contacts;
  const moving = useRef(false);
  const complete = () => {
    moving.current = false;
    const target = current.current;
    if (!target?.signal?.aborted) target?.onLand(id);
  };
  // Called after useCardPose's layout effect, which starts changed poses first.
  useLayoutEffect(() => {
    if (!moving.current || reduced) complete();
  }, [contacts, id, reduced]);
  return {
    start: () => {
      moving.current = true;
    },
    complete,
  };
}

/** Only actual scene cards can promise a future pose contact. */
export function useBoardContactsReady(ids: readonly string[]) {
  const contacts = useContext(BoardTransferContacts);
  useEffect(() => {
    if (!contacts?.signal?.aborted) contacts?.onReady(ids);
  }, [contacts, ids]);
}
