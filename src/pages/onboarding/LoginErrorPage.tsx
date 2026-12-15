import { useLocation, useNavigate } from 'react-router-dom';

import type { WebLoginProvider } from '@/api/token';
import { useAppStore, type WebLoginFailure } from '@/data/store';
import { Button, Icon, Logo, StateMessage } from '@/design-system';

import styles from './LoginErrorPage.module.css';
import { type LoginErrorState, redirectTarget } from './loginRedirect';

const PROVIDER_NAME: Record<WebLoginProvider, string> = { kakao: '카카오', apple: 'Apple' };

function failureMessage(reason: WebLoginFailure, provider: WebLoginProvider | undefined) {
  const name = provider ? PROVIDER_NAME[provider] : '로그인';
  switch (reason) {
    case 'expired':
      return {
        title: '로그인 정보가 만료되었습니다',
        description: '로그인을 시작한 지 오래되었거나 인증 정보를 확인할 수 없습니다.\n다시 로그인해주세요.',
      };
    case 'provider':
      return {
        title: `${name} 서버에 연결하지 못했습니다`,
        description: '일시적인 문제일 수 있습니다.\n잠시 후 다시 시도해주세요.',
      };
    case 'network':
      return {
        title: '네트워크 연결 실패',
        description: '요청을 처리하는 중 네트워크 오류가 발생했습니다.\n잠시 후 다시 시도해주세요.',
      };
    default:
      return {
        title: provider ? `${name} 로그인에 실패했습니다` : '로그인에 실패했습니다',
        description: '로그인을 처리하는 중 오류가 발생했습니다.\n잠시 후 다시 시도해주세요.',
      };
  }
}

/**
 * 카카오·Apple 로그인 실패(/login/error). 시안이 없어 로그인 화면(2423:12739)의 배경·로고·카드에
 * 네트워크 연결 실패(1338:6567)와 같은 StateMessage를 얹었다.
 * - '다시 로그인': 실패한 제공자로 바로 다시 시작한다. 주소로 직접 들어와 제공자를 모르면 '로그인 화면으로'만 둔다.
 * - 원래 가려던 경로(from)는 두 버튼 모두 유지한다.
 */
export default function LoginErrorPage() {
  const navigate = useNavigate();
  const state = useLocation().state as Partial<LoginErrorState> | null;
  const provider = state?.provider;
  const reason = state?.reason ?? 'unknown';
  const { title, description } = failureMessage(reason, provider);

  const handleRetry = (retryProvider: WebLoginProvider) => {
    void useAppStore.getState().startWebLogin(retryProvider, redirectTarget(state?.from));
  };

  const handleBack = () => {
    navigate('/login', { replace: true, state: state?.from ? { from: state.from } : null });
  };

  return (
    <main className={styles.page}>
      <Logo variant="lockup" color="var(--color-primary)" className={styles.logo} />
      <section className={styles.card} role="alert">
        <StateMessage
          icon={
            reason === 'network' ? (
              <Icon name="wifi-off-circle" />
            ) : (
              <Icon name="warning-circle-fill" size={68} color="var(--color-warning-1)" />
            )
          }
          title={title}
          description={description}
          actions={
            <>
              <Button variant={provider ? 'outline' : 'primary'} onClick={handleBack}>
                로그인 화면으로
              </Button>
              {provider && (
                <Button icon="refresh" onClick={() => handleRetry(provider)}>
                  다시 로그인
                </Button>
              )}
            </>
          }
        />
      </section>
    </main>
  );
}
