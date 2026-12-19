import { defaultWindowIcon } from '@tauri-apps/api/app';
import { Menu, MenuItem, Submenu } from '@tauri-apps/api/menu';
import { TrayIcon } from '@tauri-apps/api/tray';

const TRAY_ID = 'mediakit-tray';
let initPromise: Promise<TrayIcon | null> | null = null;

export async function initTray(): Promise<TrayIcon | null> {
    if (initPromise) return initPromise;

    initPromise = (async () => {
        try {
            const existing = await TrayIcon.getById(TRAY_ID);
            if (existing) return existing;

            const openItem = await MenuItem.new({
                id: 'open',
                text: 'Open',
                action: () => {
                    console.log('Open');
                },
            });

            const fileSubmenu = await Submenu.new({
                text: 'File',
                items: [openItem],
            });

            const menu = await Menu.new({
                items: [fileSubmenu],
            });

            const icon = await defaultWindowIcon();

            return await TrayIcon.new({
                id: TRAY_ID,
                icon: icon ?? undefined,
                menu,
                tooltip: 'MediaKit',
            });
        } catch (error) {
            console.error('Failed to initialize tray icon:', error);
            initPromise = null;
            return null;
        }
    })();

    return initPromise;
}
