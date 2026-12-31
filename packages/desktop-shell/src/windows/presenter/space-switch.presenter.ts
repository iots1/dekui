/**
 * Changing workspace takes a moment: the screen slides only once it has been drawn again. The
 * keyboard leaves the old workspace at once, so that nothing typed meanwhile reaches it.
 */
import type { ISpaceSwitch } from './interfaces/space-switch.interface.ts';
import type { IWindowScreen } from './interfaces/window-screen.interface.ts';

export function createSpaceSwitch(
    screen: Pick<IWindowScreen, 'slide' | 'parkKeyboard' | 'unparkKeyboard'>,
): ISpaceSwitch {
    let space = 0;
    let heading = 0;

    return {
        get space(): number {
            return space;
        },
        get heading(): number {
            return heading;
        },
        goTo(index, then): void {
            if (index === heading) {
                then();
                return;
            }
            const direction = index > heading ? 'forward' : 'back';
            heading = index;
            screen.parkKeyboard();
            screen.slide(direction, () => {
                // A later switch has overtaken this one, and its own slide is still to come.
                if (index !== heading) return;
                space = index;
                then();
                screen.unparkKeyboard();
            });
        },
    };
}
