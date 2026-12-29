import clsx from 'clsx';
import { type CSSProperties, type HTMLAttributes, useId, useMemo } from 'react';

import markUrl from '@/assets/logo/orbit-mark.svg?no-inline';
import heroSvg from '@/assets/logo/orbit-wordmark-hero.svg?raw';
import wordmarkSvg from '@/assets/logo/orbit-wordmark.svg?raw';

import { prepareSvg } from '../internal/inlineSvg';
import styles from './Logo.module.css';

/**
 * - lockup: 마크 + 'Orbit' 워드마크(125×32). 사이드바 로고(Figma `Side bar` 456:4284 / Frame 3).
 * - wordmark: 'Orbit' 글자만(KIMM_Bold 32px 글자 외곽, 84×25).
 * - hero: 로그인 화면의 큰 'Orbit'(KIMM_Bold 123.6px, 323×94, 2423:12794).
 * - mark: Orbit 앱 아이콘(기본 28×28, Figma 51520:24404).
 */
export type LogoVariant = 'lockup' | 'wordmark' | 'hero' | 'mark';

const SOURCES = {
  lockup: { width: 125, height: 32 },
  wordmark: { width: 84, height: 25, svg: wordmarkSvg.trim() },
  hero: { width: 323, height: 94, svg: heroSvg.trim() },
  mark: { width: 28, height: 28 },
};

export interface LogoProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'color' | 'children'> {
  variant?: LogoVariant;
  /** 세로 크기(px). 가로는 비율대로. 기본은 원래 크기. */
  height?: number;
  /** 워드마크 색. 앱 아이콘은 원본 그라데이션을 유지한다. */
  color?: string;
  /** 접근성 이름. 기본 'Orbit' */
  title?: string;
}

/** Orbit 로고. KIMM_Bold 글꼴 대신 Figma에서 외곽선으로 내보낸 SVG를 쓴다. */
export function Logo({ variant = 'lockup', height, color, title = 'Orbit', className, style, ...rest }: LogoProps) {
  const uid = useId();
  const source = SOURCES[variant];
  const h = height ?? source.height;
  const scale = h / source.height;
  const w = source.width * scale;
  const markSize = SOURCES.mark.width * scale;
  const html = useMemo(() => {
    if (variant === 'mark') return null;
    const { svg, width, height } = variant === 'hero' ? SOURCES.hero : SOURCES.wordmark;
    return prepareSvg(svg, uid, width * scale, height * scale);
  }, [variant, uid, scale]);
  const mergedStyle: CSSProperties = { width: w, height: h, ...(color ? { color } : null), ...style };
  return (
    <span
      {...rest}
      className={clsx(styles.logo, className)}
      style={mergedStyle}
      role="img"
      aria-label={title}
    >
      {(variant === 'lockup' || variant === 'mark') && (
        <img src={markUrl} style={{ width: markSize, height: markSize }} alt="" />
      )}
      {html && (
        <span
          // 기존 125×32 로고에서 글자 외곽선이 시작하는 지점 (40.112, 2.416).
          style={variant === 'lockup' ? { marginLeft: 12.112 * scale, marginTop: 2.416 * scale } : undefined}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </span>
  );
}
