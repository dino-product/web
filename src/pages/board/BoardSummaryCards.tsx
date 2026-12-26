import clsx from 'clsx';

import type { BoardSummary } from '@/data/selectors';
import { TASK_STATUS_LABEL } from '@/data/types';

import styles from './BoardSummaryCards.module.css';

/** 51331:27218 — 작업중은 같은 이름의 탭에 표시하는 건수를 쓴다. */
export default function BoardSummaryCards({ summary }: { summary: BoardSummary }) {
  const cards = [
    { label: '총 작업', count: summary.total, tone: styles.total },
    { label: TASK_STATUS_LABEL.IN_PROGRESS, count: summary.byStatus.IN_PROGRESS },
    { label: '지연', count: summary.delayed, tone: summary.delayed > 0 && styles.delayed },
    { label: TASK_STATUS_LABEL.COMPLETED, count: summary.completed },
  ];

  return (
    <ul className={styles.cards}>
      {cards.map(({ label, count, tone }) => (
        <li key={label} className={clsx(styles.card, tone)}>
          <span className={styles.label}>{label}</span>
          <span className={styles.value}>
            <span className={styles.count}>{count}</span>
            <span className="t-body-l-bold">건</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
