/**
 * 새 작업 등록 모달(Figma 1282:7973 미입력, 1325:8053 입력, 1834:13179 작업 유형 드롭다운 열림). 담당: timetable 섹션.
 * 사용처: 타임테이블 '새 작업 등록'·네트워크 실패 '작업 등록으로', 작업 목록 '새 작업 등록'.
 *
 * - 저장 활성: 작업명(필수, 라벨 '*')을 입력하면 활성(미입력 시안은 비활성, 입력 시안은 활성). 담당기사·시간은 비워도
 *   대기함(등록)으로 저장되고(디자이너 전달사항: 등록 = 담당기사·시간 중 하나라도 비어 대기함에 있는 작업), 작업 유형은
 *   유형이 없는 발주사에서도 등록할 수 있게 필수에서 뺐다.
 * - 저장 실패: 입력값을 남긴 채 저장 버튼 위에 실패 사유(서버 안내 문구)를 헬퍼 텍스트로 보인다. 다시 저장하거나 다시 열면 지운다.
 * - 작업 날짜: 열 때 TaskRegisterDateContext(타임테이블이 보고 있는 날짜, 없으면 오늘)로 채우고, 누르면 달력에서 바꾼다.
 * - 저장: createTask. 기사·날짜·시작 시간·소요 시간이 모두 있으면 그 날짜·시간에 바로 배정(타임테이블), 하나라도 없으면
 *   입력한 값을 남긴 채 등록(대기함). 서버가 입력 규칙에 어긋난다고 거절하면 아래 '저장 실패'처럼 헬퍼 텍스트로 보인다.
 * - 일정 충돌: 같은 기사·시간대에 작업이 있어 서버가 등록하지 않으면 등록 모달을 잠시 감추고 일정 충돌 경고(1325:10373, 타임테이블
 *   배정과 같은 모달)를 띄운다. '충돌 확인 후 배치'는 겹침을 확인한 것으로 다시 등록하고, 취소는 입력값이 남은 등록 모달로 돌아간다.
 * - 현장 사진: 최대 6장. 남은 칸보다 많이 고르면 하나도 붙이지 않고 안내 문구 자리에 사유를 보인다(사진을 바꾸거나 다시 열면 지운다).
 *   저장하면 장마다 업로드 주소를 받아 올린 뒤 등록에 붙인다(store createTask).
 * - 주소 검색: 카카오 우편번호 서비스 팝업(lib/kakaoPostcode)으로 고른 우편번호·기본 주소를 채운다. 팝업 시안이 없어 카카오 화면을
 *   그대로 쓴다. 좌표는 서버가 저장할 때 기본 주소로 구한다.
 */
import clsx from 'clsx';
import { type ChangeEvent, type ReactNode, useContext, useEffect, useId, useRef, useState } from 'react';

import { Button, Field, Icon, Modal, ModalPanel, TextField } from '@/design-system';
import { today } from '@/lib/date';
import { formatNumber, formatPhone } from '@/lib/format';
import { loadPostcode, openPostcodeSearch } from '@/lib/kakaoPostcode';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { MAX_SITE_PHOTOS, PAYMENT_METHODS, SITE_PHOTO_CONTENT_TYPES } from '@/data/constants';
import { sitePhotoContentType } from '@/data/rules';
import { useActiveTechnicians, useActiveTypes } from '@/data/selectors';
import { type CreateTaskResult, useAppStore } from '@/data/store';
import type { IsoDate, ScheduleConflict, TaskCustomer } from '@/data/types';
import { ConflictDialog } from '@/pages/timetable/AssignDialogs';

import closeIcon from './assets/close.svg';
import { DateSelect } from './DateSelect';
import { OptionSelect } from './OptionSelect';
import { TaskRegisterDateContext } from './registerDate';
import { DURATION_OPTIONS, START_TIME_OPTIONS, START_TIME_SCROLL_HINT } from './scheduleOptions';
import styles from './TaskRegisterModal.module.css';

export interface TaskRegisterModalProps {
  open: boolean;
  onClose: () => void;
  /** 저장 성공 시 새 작업 ID */
  onCreated?: (taskId: string) => void;
}

const PAYMENT_OPTIONS = PAYMENT_METHODS.map((method) => ({ value: method, label: method }));

/** 파일 선택 창이 보여 줄 형식. 형식을 비워 주는 브라우저를 위해 HEIC·HEIF 확장자도 넣는다 */
const SITE_PHOTO_ACCEPT = [...SITE_PHOTO_CONTENT_TYPES, '.heic', '.heif'].join(',');

interface FormState {
  title: string;
  workTypeId: string | null;
  technicianId: string | null;
  /** 작업 날짜. 열 때 타임테이블이 보고 있는 날짜(없으면 오늘)로 채운다 */
  date: IsoDate;
  startTime: string | null;
  duration: string | null;
  customerName: string;
  customerPhone: string;
  zipCode: string;
  address: string;
  addressDetail: string;
  price: string;
  paymentMethod: string | null;
  /** 고른 현장 사진(파일과 미리보기 data URL). 등록할 때 파일을 올린다 */
  photos: { file: File; preview: string }[];
}

const EMPTY_FORM: Omit<FormState, 'date'> = {
  title: '',
  workTypeId: null,
  technicianId: null,
  startTime: null,
  duration: null,
  customerName: '',
  customerPhone: '',
  zipCode: '',
  address: '',
  addressDetail: '',
  price: '',
  paymentMethod: null,
  photos: [],
};

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function SectionTitle({ children, optional = false }: { children: ReactNode; optional?: boolean }) {
  return (
    <h3 className={clsx('t-body-m-semibold', styles.sectionTitle)}>
      {children}
      {optional && <span className={clsx('t-body-xs-medium', styles.optional)}>(선택)</span>}
    </h3>
  );
}

export default function TaskRegisterModal({ open, onClose, onCreated }: TaskRegisterModalProps) {
  const contextDate = useContext(TaskRegisterDateContext);
  const createTask = useAppStore((s) => s.createTask);
  const workTypes = useActiveTypes('WORK');
  const technicians = useActiveTechnicians();
  const [form, setForm] = useState<FormState>(() => ({ ...EMPTY_FORM, date: contextDate ?? today() }));
  const [failure, setFailure] = useState<string | null>(null);
  /** 남은 칸보다 많이 골라 첨부를 거절한 사유. 사진 안내 문구 자리에 보인다 */
  const [photoError, setPhotoError] = useState<string | null>(null);
  /** 서버가 겹쳐 등록하지 않은 기존 작업과, 확인하면 다시 보낼 등록 */
  const [conflict, setConflict] = useState<{
    conflicts: ScheduleConflict[];
    confirm: () => Promise<CreateTaskResult>;
  } | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  const fileRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  const failureId = `${uid}-failure`;
  // 저장 응답 전에 다시 누르면 같은 작업이 두 건 등록돼 진행 중 저장은 거른다.
  const [saving, saveOnce] = useSingleFlight();

  // 열 때마다 빈 양식에서 시작한다(미입력 시안). 렌더 중에 맞춰 이전 입력값이 한 프레임도 보이지 않게 한다.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setForm({ ...EMPTY_FORM, date: contextDate ?? today() });
      setFailure(null);
      setPhotoError(null);
      setConflict(null);
    }
  }

  // 주소 검색 스크립트를 열 때 미리 받아 둔다. 클릭 뒤에 받으면 팝업이 차단될 수 있다. 실패하면 클릭할 때 다시 받는다.
  useEffect(() => {
    if (open) loadPostcode().catch(() => undefined);
  }, [open]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const canSave = form.title.trim().length > 0;

  const handlePhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    // 서버가 받지 않는 형식(GIF·SVG 등)은 고르지 않는다. 섞이면 등록 전체가 실패한다.
    const files = Array.from(event.target.files ?? []).filter((file) => sitePhotoContentType(file) !== null);
    event.target.value = '';
    if (!files.length) return;
    const room = MAX_SITE_PHOTOS - form.photos.length;
    // 남은 칸보다 많으면 일부만 붙이지 않고 이번 선택을 통째로 거절한다. 어떤 사진이 빠졌는지 모르는 채 붙지 않게 한다.
    if (files.length > room) {
      setPhotoError(`최대 ${MAX_SITE_PHOTOS}장까지 첨부할 수 있어요. ${room}장 이하로 다시 골라 주세요.`);
      return;
    }
    setPhotoError(null);
    const previews = await Promise.all(files.map(readAsDataUrl));
    const added = files.map((file, index) => ({ file, preview: previews[index] }));
    // 미리보기를 읽는 동안 다른 선택이 먼저 붙었을 수 있어 최대 장수로 한 번 더 자른다
    setForm((prev) => ({ ...prev, photos: [...prev.photos, ...added].slice(0, MAX_SITE_PHOTOS) }));
  };

  const removePhoto = (index: number) => {
    setPhotoError(null);
    setForm((prev) => ({ ...prev, photos: prev.photos.filter((_, i) => i !== index) }));
  };

  // 등록 실패는 입력값을 남긴 채 사유를 보이고, 겹치면 일정 충돌 경고를 띄우고, 등록되면 닫는다.
  const settle = (result: CreateTaskResult) => {
    if ('reason' in result) {
      setFailure(result.reason);
      return;
    }
    if ('conflicts' in result) {
      setConflict(result);
      return;
    }
    onCreated?.(result.id);
    onClose();
  };

  const handleConfirmConflict = () =>
    saveOnce(async () => {
      if (!conflict) return;
      setConflict(null);
      settle(await conflict.confirm());
    });

  const handleSave = () =>
    saveOnce(async () => {
      if (!canSave) return;
      setFailure(null);
      const hasCustomer = [form.customerName, form.customerPhone, form.zipCode, form.address, form.addressDetail].some(
        (v) => v.trim() !== '',
      );
      const customer: TaskCustomer | null = hasCustomer
        ? {
            name: form.customerName.trim(),
            phone: form.customerPhone,
            zipCode: form.zipCode,
            address: form.address,
            addressDetail: form.addressDetail.trim(),
          }
        : null;
      const priceDigits = form.price.replace(/\D/g, '');
      const result = await createTask({
        title: form.title,
        workTypeId: form.workTypeId,
        technicianId: form.technicianId,
        date: form.date,
        startTime: form.startTime,
        durationMinutes: form.duration ? Number(form.duration) : null,
        customer,
        price: priceDigits ? Number(priceDigits) : null,
        paymentMethod: form.paymentMethod,
        sitePhotos: form.photos.map((photo) => photo.file),
      });
      settle(result);
    });

  const photoSlots = MAX_SITE_PHOTOS - (form.photos.length < MAX_SITE_PHOTOS ? 1 : 0) - form.photos.length;

  return (
    <>
    <Modal open={open && !conflict} onClose={onClose} aria-label="새 작업 등록">
      <ModalPanel
        title="새 작업 등록"
        className={styles.panel}
        bodyClassName={styles.body}
        headerRight={
          <button type="button" className={styles.close} aria-label="닫기" onClick={onClose}>
            <img src={closeIcon} alt="" />
          </button>
        }
      >
        <div className={styles.column}>
          {/* 기본 정보 1325:5513 */}
          <section className={styles.card}>
            <SectionTitle>기본 정보</SectionTitle>
            <div className={styles.fields}>
              <Field
                label={
                  <>
                    작업명
                    <span className={styles.required} aria-hidden="true">
                      *
                    </span>
                  </>
                }
                htmlFor={`${uid}-title`}
              >
                <TextField
                  id={`${uid}-title`}
                  aria-required
                  placeholder="예) 배관 누수 점검 및 교체"
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                />
              </Field>
              <div className={styles.row}>
                <Field label="작업 유형" htmlFor={`${uid}-type`}>
                  <OptionSelect
                    id={`${uid}-type`}
                    value={form.workTypeId}
                    options={workTypes.map((t) => ({ value: t.id, label: t.name }))}
                    onChange={(v) => set('workTypeId', v)}
                    placeholder="작업 유형 선택"
                  />
                </Field>
                <Field label="담당기사" htmlFor={`${uid}-tech`}>
                  <OptionSelect
                    id={`${uid}-tech`}
                    value={form.technicianId}
                    options={technicians.map((m) => ({ value: m.id, label: m.name }))}
                    onChange={(v) => set('technicianId', v)}
                    placeholder="담당 기사 선택"
                  />
                </Field>
              </div>
              <div className={styles.row}>
                <Field label="작업 날짜" htmlFor={`${uid}-date`} className={styles.dateField}>
                  <DateSelect id={`${uid}-date`} value={form.date} onChange={(v) => set('date', v)} />
                </Field>
                <Field label="시작 시간" htmlFor={`${uid}-start`}>
                  <OptionSelect
                    id={`${uid}-start`}
                    value={form.startTime}
                    options={START_TIME_OPTIONS}
                    onChange={(v) => set('startTime', v)}
                    placeholder="시간 선택"
                    scrollHint={START_TIME_SCROLL_HINT}
                  />
                </Field>
                <Field label="예상 소요 시간" htmlFor={`${uid}-duration`}>
                  <OptionSelect
                    id={`${uid}-duration`}
                    value={form.duration}
                    options={DURATION_OPTIONS}
                    onChange={(v) => set('duration', v)}
                    placeholder="소요 시간 선택"
                  />
                </Field>
              </div>
            </div>
          </section>

          {/* 고객 정보 1325:5398 */}
          <section className={styles.card}>
            <SectionTitle optional>고객 정보 </SectionTitle>
            <div className={styles.fields}>
              <div className={styles.row}>
                <Field label="고객명" htmlFor={`${uid}-customer`}>
                  <TextField
                    id={`${uid}-customer`}
                    placeholder="고객 이름"
                    value={form.customerName}
                    onChange={(e) => set('customerName', e.target.value)}
                  />
                </Field>
                <Field label="연락처" htmlFor={`${uid}-phone`}>
                  <TextField
                    id={`${uid}-phone`}
                    inputMode="tel"
                    placeholder="010-0000-0000"
                    value={form.customerPhone}
                    onChange={(e) => set('customerPhone', formatPhone(e.target.value))}
                  />
                </Field>
              </div>
              <Field label="주소" htmlFor={`${uid}-zip`}>
                <div className={styles.addressRow}>
                  <TextField
                    id={`${uid}-zip`}
                    className={styles.zip}
                    readOnly
                    placeholder="우편번호"
                    value={form.zipCode}
                  />
                  <Button
                    variant="outline"
                    icon="search"
                    style={{ borderRadius: 8 }}
                    onClick={() =>
                      openPostcodeSearch(({ zipCode, address }) =>
                        setForm((prev) => ({ ...prev, zipCode, address })),
                      ).catch((error: unknown) => console.error('[주소 검색] 실패:', error))
                    }
                  >
                    주소 검색
                  </Button>
                </div>
                <TextField readOnly placeholder="기본 주소" value={form.address} aria-label="기본 주소" />
                <TextField
                  placeholder="상세 주소를 입력하세요"
                  value={form.addressDetail}
                  aria-label="상세 주소"
                  onChange={(e) => set('addressDetail', e.target.value)}
                />
              </Field>
            </div>
          </section>
        </div>

        <div className={clsx(styles.column, styles.rightColumn)}>
          <div className={styles.rightCards}>
            {/* 요금 정보 1325:5574 */}
            <section className={styles.card}>
              <SectionTitle optional>요금 정보 </SectionTitle>
              <div className={styles.fields}>
                <div className={styles.row}>
                  <Field label="작업 금액" htmlFor={`${uid}-price`}>
                    <TextField
                      id={`${uid}-price`}
                      inputMode="numeric"
                      placeholder="0"
                      suffix="원"
                      value={form.price}
                      onChange={(e) => {
                        // 숫자만 남긴다. 다만 음수 부호가 든 입력(붙여넣기 포함)은 받지 않아 '-150000'이
                        // 조용히 150,000으로 바뀌어 금액 의미가 달라지지 않게 한다.
                        if (e.target.value.includes('-')) return;
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 12);
                        set('price', digits ? formatNumber(Number(digits)) : '');
                      }}
                    />
                  </Field>
                  <Field label="결제 방식" htmlFor={`${uid}-payment`}>
                    <OptionSelect
                      id={`${uid}-payment`}
                      value={form.paymentMethod}
                      options={PAYMENT_OPTIONS}
                      onChange={(v) => set('paymentMethod', v)}
                      placeholder="결제 방식 선택"
                    />
                  </Field>
                </div>
              </div>
            </section>

            {/* 현장 사진 1325:5606 — 고른 사진을 왼쪽부터 채우고 그 다음 칸에 사진 첨부 칸, 남은 칸은 빈 칸. 최대 6장 */}
            <section className={styles.card}>
              <div className={styles.photoHeader}>
                <SectionTitle optional>현장 사진 </SectionTitle>
                {photoError ? (
                  <p className={clsx('t-caption-m-medium', styles.captionError)} role="alert">
                    {photoError}
                  </p>
                ) : (
                  <p className={clsx('t-caption-m-medium', styles.caption)}>이미지를 첨부하세요 (최대 6장)</p>
                )}
              </div>
              <div className={styles.photoGrid}>
                {form.photos.map((photo, index) => (
                  <div key={`${index}-${photo.file.name}`} className={styles.photoItem}>
                    <img className={styles.photo} src={photo.preview} alt={`현장 사진 ${index + 1}`} />
                    <button
                      type="button"
                      className={styles.removePhoto}
                      aria-label={`현장 사진 ${index + 1} 삭제`}
                      onClick={() => removePhoto(index)}
                    >
                      <Icon name="close" size={20} />
                    </button>
                  </div>
                ))}
                {form.photos.length < MAX_SITE_PHOTOS && (
                  <button type="button" className={styles.addPhoto} onClick={() => fileRef.current?.click()}>
                    <Icon name="plus" size={40} color="var(--color-gray-800)" />
                    <span className="t-caption-m-medium">사진 첨부</span>
                  </button>
                )}
                {Array.from({ length: photoSlots }, (_, index) => (
                  <span key={`slot-${index}`} className={styles.photoSlot}>
                    <Icon name="image" />
                  </span>
                ))}
              </div>
              <input
                ref={fileRef}
                className={styles.fileInput}
                type="file"
                accept={SITE_PHOTO_ACCEPT}
                multiple
                tabIndex={-1}
                aria-hidden
                onChange={handlePhotos}
              />
            </section>
          </div>

          <div className={styles.footer}>
            {failure && (
              <p id={failureId} className={clsx('t-caption-m-medium', styles.failure)} role="alert">
                {failure}
              </p>
            )}
            <div className={styles.actions}>
              <Button size="lg" variant="secondary" style={{ width: 97 }} onClick={onClose}>
                취소
              </Button>
              <Button
                size="lg"
                style={{ width: 173 }}
                disabled={!canSave || saving}
                aria-describedby={failure ? failureId : undefined}
                onClick={handleSave}
              >
                저장
              </Button>
            </div>
          </div>
        </div>
      </ModalPanel>
    </Modal>
    <ConflictDialog
      open={open && conflict !== null}
      conflicts={conflict?.conflicts ?? []}
      onCancel={() => setConflict(null)}
      onConfirm={handleConfirmConflict}
    />
    </>
  );
}
