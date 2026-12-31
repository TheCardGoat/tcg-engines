import { m } from "../../i18n/messages";
import styles from "./RiftboundPracticeLoading.module.css";

export function RiftboundPracticeLoading() {
  return (
    <div className={styles.screen} role="status">
      <div className={styles.seal} aria-hidden="true">
        <div className={styles.dial} />
        <div className={styles.cards}>
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className={styles.title}>{m.riftbound_label()}</div>
      <div className={styles.status}>{m.preparing_game()}</div>
    </div>
  );
}
