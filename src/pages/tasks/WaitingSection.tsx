import clsx from 'clsx';

import { Button, Icon, Pagination, StatusChip } from '@/design-system';
import { getUnassignedReason } from '@/data/selectors';
import type { Task } from '@/data/types';

import styles from './WaitingSection.module.css';

/**
 * 대기함 잔여·거절 작업(450:2651의 2293:11933). 등록 상태 작업(거절 포함)을 등록 오래된 순으로 보여 준다.
 * 수정본 51331:22069는 한 쪽에 3줄을 표시한다.
 */
const PAGE_SIZE = 3;

interface WaitingSectionProps {
  tasks: Task[];
  page: number;
  onPageChange: (page: number) => void;
  memberName: (id: string | null) => string;
  onAssign: (taskId: string) => void;
}

function BoxTitle() {
  return (
    <h2 className={`t-body-m-semibold ${styles.title}`}>
      <Icon name="box-fill" size={28} color="var(--color-primary)" />
      대기함 잔여 · 거절 작업
    </h2>
  );
}

/** '담당기사 · 시간 미지정'의 가운뎃점은 Bold(456:4450) */
function Reason({ text }: { text: string }) {
  const parts = text.split(' · ');
  if (parts.length < 2) return <>{text}</>;
  return (
    <>
      {parts[0]}
      <b className={styles.dot}> ·</b> {parts.slice(1).join(' · ')}
    </>
  );
}

export function WaitingSection({ tasks, page, onPageChange, memberName, onAssign }: WaitingSectionProps) {
  if (tasks.length === 0) {
    // 1771:7266 — 대기함이 비면 제목 줄만 있는 73px 상자(페이지네이션 없음)
    return (
      <section className={styles.section} aria-label="대기함 잔여 · 거절 작업">
        <div className={styles.header}>
          <BoxTitle />
          <p className={clsx('t-body-m-semibold', styles.summary, styles.empty)}>대기함이 비었어요</p>
        </div>
      </section>
    );
  }

  const rejectedCount = tasks.filter((task) => task.rejection).length;
  const pageCount = Math.ceil(tasks.length / PAGE_SIZE);
  const current = Math.min(Math.max(1, page), pageCount);
  const rows = tasks.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <section className={styles.section} aria-label="대기함 잔여 · 거절 작업">
      <details open className={styles.box}>
        <summary className={styles.header}>
          <BoxTitle />
          <span className={clsx('t-body-m-semibold', styles.summary)}>
            대기 {tasks.length - rejectedCount}건 · 거절 {rejectedCount}건
          </span>
          <span className={clsx('t-body-s-medium', styles.counts)}>
            <span className={styles.count}>등록 {tasks.length - rejectedCount}건</span>
            <span className={clsx(styles.count, styles.countRejected)}>거절 {rejectedCount}건</span>
          </span>
        </summary>
        <div className={styles.content}>
          <div className={`t-body-xs-medium ${styles.columns}`} aria-hidden>
            <span className={styles.colTitle}>작업명</span>
            <span className={styles.colStatus}>상태</span>
            <span className={styles.colReason}>미처리 사유</span>
            <span className={styles.colRegistrant}>등록자</span>
          </div>
          <ul className={styles.rows}>
            {rows.map((task) => (
              <li key={task.id} className={styles.row}>
                <div className={`t-body-s-medium ${styles.cells}`}>
                  <span className={styles.cellTitle}>{task.title}</span>
                  <span className={styles.chips}>
                    <StatusChip status="REGISTERED" />
                    {task.rejection && <StatusChip status="REJECTED" />}
                  </span>
                  <span className={styles.cellReason}>
                    <Reason text={getUnassignedReason(task) ?? ''} />
                  </span>
                  <span className={styles.cellRegistrant}>{memberName(task.registrantId)}</span>
                </div>
                <Button variant="secondary" className={styles.assignButton} onClick={() => onAssign(task.id)}>
                  배정하기
                </Button>
              </li>
            ))}
          </ul>
        </div>
        {tasks.length > PAGE_SIZE && (
          <Pagination
            className={styles.pagination}
            page={current}
            pageCount={pageCount}
            onChange={onPageChange}
            summary={`${tasks.length}건 중 ${rows.length}건 표시`}
          />
        )}
      </details>
    </section>
  );
}
