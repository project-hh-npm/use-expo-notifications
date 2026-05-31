import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';

/**
 * 앱이 종료된 상태에서 알림을 탭해 실행된 경우
 * 딥링크 처리를 위한 초기 응답을 반환합니다.
 */
export function useNotificationDeepLink(
  handler: (response: Notifications.NotificationResponse) => void
): void {
  useEffect(() => {
    // 콜드 스타트 시 초기 응답 처리
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) handler(response);
    });
  }, []);
}
