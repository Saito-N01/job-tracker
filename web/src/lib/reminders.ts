import { createContext, useContext } from "react";

/** 上部の通知を取り直す関数。枠(AppShell)が渡す。 */
export const RefreshRemindersContext = createContext<() => void>(() => {});

/** 予定を変えると通知も変わる。通知は上部のナビが持つため、変えた画面から取り直しを頼む。 */
export const useRefreshReminders = () => useContext(RefreshRemindersContext);
