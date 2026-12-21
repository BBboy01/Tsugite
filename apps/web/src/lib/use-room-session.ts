import { useEffect, useState, useSyncExternalStore } from "react";

import { readSettings, readWorkspaceSnapshot } from "@iris/shared";

import { getIdentity } from "./room-client";
import { RoomSession } from "./room-session";

export function useRoomSession(roomId: string) {
  const [session] = useState(
    () =>
      new RoomSession({
        roomId,
        identity: getIdentity(),
      }),
  );
  const { client, typeScript } = session;
  const [{ files, folders }, setWorkspace] = useState(() =>
    readWorkspaceSnapshot(client.doc),
  );
  const [settings, setSettings] = useState(() => readSettings(client.doc));
  const status = useSyncExternalStore(
    client.subscribeStatus,
    client.getStatusSnapshot,
    client.getStatusSnapshot,
  );
  const members = useSyncExternalStore(
    client.subscribePresence,
    client.getMembersSnapshot,
    client.getMembersSnapshot,
  );
  const hasPendingChanges = useSyncExternalStore(
    client.subscribeSync,
    client.getPendingChangesSnapshot,
    client.getPendingChangesSnapshot,
  );
  const hasReceivedSnapshot = useSyncExternalStore(
    client.subscribeSnapshot,
    client.getSnapshotReceived,
    client.getSnapshotReceived,
  );

  useEffect(() => {
    const preventPendingUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const updateUnloadProtection = () => {
      if (client.hasPendingChanges) {
        window.addEventListener("beforeunload", preventPendingUnload);
      } else {
        window.removeEventListener("beforeunload", preventPendingUnload);
      }
    };
    updateUnloadProtection();
    const unsubscribe = client.subscribeSync(updateUnloadProtection);
    return () => {
      unsubscribe();
      window.removeEventListener("beforeunload", preventPendingUnload);
    };
  }, [client]);

  useEffect(
    () =>
      session.mount((changes) => {
        if (changes.workspace) setWorkspace(readWorkspaceSnapshot(client.doc));
        if (changes.settings) setSettings(readSettings(client.doc));
      }),
    [client, session],
  );

  return {
    client,
    typeScript,
    files,
    folders,
    settings,
    status,
    members,
    hasPendingChanges,
    hasReceivedSnapshot,
  };
}
