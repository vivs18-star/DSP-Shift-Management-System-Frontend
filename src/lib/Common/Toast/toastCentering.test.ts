import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const read = (relativePath: string) =>
  readFileSync(new URL(relativePath, import.meta.url), 'utf8');

const toastCss = read('./toast.css');
const globalCss = read('../../../index.css');
const layoutSource = read('../../../components/Layout/index.tsx');
const appSource = read('../../../App.tsx');
const toastSource = read('./index.tsx');
const toastApiSource = read('./toast.ts');
const customToastSource = read('./CustomToast.tsx');

const centeredContainerRule = toastCss.slice(
  toastCss.indexOf('.rg-toast-container--center {'),
  toastCss.indexOf('@keyframes rg-toast-center-in')
);
const mobileBlock = toastCss.slice(
  toastCss.indexOf('@media (max-width: 1023px)')
);

describe('centered toast positioning', () => {
  it('centers on the content area, not the whole window', () => {
    expect(centeredContainerRule).toContain('top: 50% !important');
    expect(centeredContainerRule).toContain(
      'left: calc(50% + var(--app-sidebar-offset, 0px) / 2) !important'
    );
    expect(centeredContainerRule).toContain(
      'transform: translate(-50%, -50%) !important'
    );
  });

  it('exposes the sidebar offset globally so overlays outside Layout can read it', () => {
    expect(globalCss).toContain('--app-sidebar-offset: 0px');
    expect(globalCss).toMatch(
      /@media \(min-width: 1280px\) \{[\s\S]*?html\[data-app-sidebar='open'\] \{\s*--app-sidebar-offset: 270px;/
    );
    expect(globalCss).toMatch(
      /html\[data-app-sidebar='collapsed'\] \{\s*--app-sidebar-offset: 78px;/
    );
  });

  it('mirrors the live sidebar state onto the document root', () => {
    expect(layoutSource).toContain(
      "root.dataset.appSidebar = isSidebarOpen ? 'open' : 'collapsed'"
    );
    expect(layoutSource).toContain('delete root.dataset.appSidebar');
  });

  it('keeps the toast vertically centered on tablet and phone widths', () => {
    expect(mobileBlock).toContain('top: 50% !important');
    expect(mobileBlock).toContain('transform: translateY(-50%) !important');
  });

  it('pins the toast to the top of the screen while a modal is open', () => {
    expect(toastCss).toContain('body.modal-open .rg-toast-container--center');
    expect(toastCss).toContain('top: 24px !important');
    expect(mobileBlock).toContain('top: 16px !important');
  });

  it('stacks the centered container above select menus and date pickers', () => {
    // Selects and date pickers sit at 10050-10100, right where a centered
    // toast lands, so the error has to outrank them.
    expect(appSource).toContain('zIndex: 10200');
  });

  it('collapses duplicate centered toasts fired by parallel validation paths', () => {
    expect(toastSource).toContain(
      'toastId: centered ? `${type}:${message}` : undefined'
    );
  });

  it('keeps success toasts disabled while saved-on-device still renders', () => {
    expect(toastApiSource).toContain('success: noopSuccessToast');
    expect(toastSource).toContain(
      "type === 'INFO' || type === 'SAVED_ON_DEVICE'"
    );
  });

  it('defines a distinct saved-on-device toast style', () => {
    expect(customToastSource).toContain('SAVED_ON_DEVICE');
    expect(customToastSource).toContain('toast.savedOnDevice');
    expect(toastCss).toContain('.rg-toast--saved-on-device');
  });
});
