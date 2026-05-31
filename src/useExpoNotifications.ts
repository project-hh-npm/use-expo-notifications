import { useEffect, useRef, useState, useCallback } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

export type NotificationPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied';

export interface UseExpoNotificationsOptions {
  /**
   * Android 알림 채널 설정
   * @default { name: 'default', importance: AndroidImportance.MAX }
   */
  androidChannel?: Notifications.NotificationChannelInput & { id: string };
  /** 포그라운드 알림 표시 여부 */
  foregroundBehavior?: Notifications.NotificationBehavior;
  /** 알림 수신 시 콜백 */
  onNotification?: (notification: Notifications.Notification) => void;
  /** 알림 탭 시 콜백 */
  onNotificationResponse?: (
    response: Notifications.NotificationResponse
  ) => void;
}

export interface UseExpoNotificationsResult {
  /** 현재 권한 상태 */
  permissionStatus: NotificationPermissionStatus;
  /** Expo Push Token */
  expoPushToken: string | undefined;
  /** 권한 요청 + 토큰 등록 실행 */
  requestPermission: () => Promise<boolean>;
  /** 마지막 수신 알림 */
  lastNotification: Notifications.Notification | undefined;
  /** 마지막 탭된 알림 응답 */
  lastResponse: Notifications.NotificationResponse | undefined;
}

/**
 * Expo 알림 전체 플로우를 단일 훅으로 추상화.
 *
 * - 권한 요청 (iOS/Android 분기)
 * - Expo Push Token 등록
 * - 포그라운드/백그라운드 핸들러 설정
 * - 리스너 자동 cleanup
 */
export function useExpoNotifications(
  options: UseExpoNotificationsOptions = {}
): UseExpoNotificationsResult {
  const {
    androidChannel = {
      id: 'default',
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    },
    foregroundBehavior = { shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false },
    onNotification,
    onNotificationResponse,
  } = options;

  const [permissionStatus, setPermissionStatus] =
    useState<NotificationPermissionStatus>('undetermined');
  const [expoPushToken, setExpoPushToken] = useState<string | undefined>();
  const [lastNotification, setLastNotification] = useState<
    Notifications.Notification | undefined
  >();
  const [lastResponse, setLastResponse] = useState<
    Notifications.NotificationResponse | undefined
  >();

  const onNotificationRef = useRef(onNotification);
  const onResponseRef = useRef(onNotificationResponse);
  onNotificationRef.current = onNotification;
  onResponseRef.current = onNotificationResponse;

  useEffect(() => {
    Notifications.setNotificationHandler({ handleNotification: async () => foregroundBehavior });

    if (Platform.OS === 'android') {
      Notifications.setNotificationChannelAsync(androidChannel.id, androidChannel);
    }

    const receiveSub = Notifications.addNotificationReceivedListener((n) => {
      setLastNotification(n);
      onNotificationRef.current?.(n);
    });
    const responseSub = Notifications.addNotificationResponseReceivedListener((r) => {
      setLastResponse(r);
      onResponseRef.current?.(r);
    });

    // 초기 권한 상태 확인
    Notifications.getPermissionsAsync().then(({ status }) => {
      setPermissionStatus(status as NotificationPermissionStatus);
    });

    return () => {
      receiveSub.remove();
      responseSub.remove();
    };
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!Device.isDevice) {
      console.warn('[use-expo-notifications] 실제 기기에서만 푸시 알림이 동작합니다.');
      return false;
    }

    const { status } = await Notifications.requestPermissionsAsync();
    setPermissionStatus(status as NotificationPermissionStatus);

    if (status !== 'granted') return false;

    const tokenData = await Notifications.getExpoPushTokenAsync();
    setExpoPushToken(tokenData.data);
    return true;
  }, []);

  return { permissionStatus, expoPushToken, requestPermission, lastNotification, lastResponse };
}
