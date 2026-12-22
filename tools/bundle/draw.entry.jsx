/* Excalidraw + React num módulo carregado sob demanda por assets/js/notes.js.
   mount(el, { scene, onChange, onReady }) → { unmount } */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Excalidraw, MainMenu, exportToSvg, serializeAsJSON, restore } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';

export function mount(el, { scene, onChange, onReady }) {
  const root = createRoot(el);
  const initial = scene ? restore(scene, null, null) : { elements: [], appState: {}, files: {} };
  root.render(
    <Excalidraw
      langCode="pt-BR"
      theme="dark"
      initialData={{ elements: initial.elements, files: initial.files, scrollToContent: true,
        appState: { viewBackgroundColor: '#ffffff', currentItemFontFamily: 5, ...(initial.appState.viewBackgroundColor ? { viewBackgroundColor: initial.appState.viewBackgroundColor } : {}) } }}
      excalidrawAPI={api => onReady && onReady(api)}
      onChange={(elements, appState, files) => onChange && onChange(elements, appState, files)}
      UIOptions={{ canvasActions: { loadScene: true, saveToActiveFile: false, toggleTheme: true } }}>
      <MainMenu>
        <MainMenu.DefaultItems.LoadScene /><MainMenu.DefaultItems.Export /><MainMenu.DefaultItems.SaveAsImage />
        <MainMenu.DefaultItems.Help /><MainMenu.DefaultItems.ClearCanvas /><MainMenu.Separator />
        <MainMenu.DefaultItems.ToggleTheme /><MainMenu.DefaultItems.ChangeCanvasBackground />
      </MainMenu>
    </Excalidraw>);
  return { unmount: () => root.unmount() };
}
export const serialize = (elements, appState, files) => serializeAsJSON(elements, appState, files, 'local');
export async function preview(elements, appState, files) {
  const live = elements.filter(e => !e.isDeleted);
  if (!live.length) return '';
  const svg = await exportToSvg({ elements: live, files, exportPadding: 16,
    appState: { exportBackground: false, exportWithDarkMode: true, viewBackgroundColor: appState.viewBackgroundColor } });
  return new XMLSerializer().serializeToString(svg);
}
