import {
    isPermissionGranted,
    requestPermission,
    sendNotification,
} from '@tauri-apps/plugin-notification';
import { getCurrentWindow } from '@tauri-apps/api/window';

interface SystemNotifyOptions {
    /** Whether the operation succeeded (`true`) or failed (`false`) */
    success: boolean;
    /** Main body text shown below the title */
    message: string;
    /** Optional custom title (defaults to "Completed" or "Operation Failed") */
    title?: string;
    /** Skip the OS banner if the app window is already focused (default: true) */
    onlyWhenUnfocused?: boolean;
}

function getNotificationSound(success: boolean): string | undefined {
    const ua = navigator.userAgent.toLowerCase();

    if (ua.includes('mac')) {
        return success ? 'Glass.aiff' : 'Basso.aiff';
    }
    if (ua.includes('win')) {
        return success ? 'Default' : 'Reminder';
    }
    if (ua.includes('linux')) {
        return success ? 'complete' : 'dialog-error';
    }

    return undefined;
}


/**
 * Sends a native OS notification with permission checks and success/error defaults.
 */
export async function notifySystem({
    success,
    message,
    title,
    onlyWhenUnfocused = true,
}: SystemNotifyOptions): Promise<void> {
    try {
        if (onlyWhenUnfocused) {
            const focused = await getCurrentWindow().isFocused();
            if (focused) return;
        }

        let granted = await isPermissionGranted();
        if (!granted) {
            granted = (await requestPermission()) === 'granted';
        }
        if (!granted) return;

        const resolvedTitle = title ?? (success ? 'Completed' : 'Operation Failed');

        sendNotification({
            title: resolvedTitle,
            body: message,
            sound: getNotificationSound(success),
        });
    } catch (error) {
        console.error('Failed to send system notification:', error);
    }
}
