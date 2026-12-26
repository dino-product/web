import clsx from 'clsx';

import helpCircle from './assets/help-circle.svg';
import liveDot from './assets/live-dot.svg';
import styles from './BoardHeader.module.css';

interface BoardHeaderProps {
  dateLabel: string;
  live: boolean;
}

/** 51331:27211 — 연결 실패 화면은 BoardPage가 따로 표시한다. */
export default function BoardHeader({ dateLabel, live }: BoardHeaderProps) {
  return (
    <header className={styles.header}>
      <h1 className={clsx('t-title-s', styles.title)}>진행 보드</h1>
      <div className={styles.meta}>
        <p className={clsx('t-body-m-semibold', styles.date)}>{dateLabel}</p>
        {live && (
          <span className={clsx('t-body-s-medium', styles.live)}>
            <img src={liveDot} alt="" />
            <span>실시간 갱신 중</span>
          </span>
        )}
        <span className={clsx('t-body-s-medium', styles.help)}>
          <img src={helpCircle} alt="" />
          연결 끊김 안내
        </span>
      </div>
    </header>
  );
}
