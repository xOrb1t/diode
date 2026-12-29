export type WidgetKind = "clock" | "timer" | "breathe" | "level" | "switch" | "matrix";
export interface Widget {
  id: string;
  kind: WidgetKind;
  label: string;
  span: 1 | 2;
  value: number;
}
export interface Board {
  version: 1;
  name: string;
  mode: "dark" | "light";
  accent: string;
  radius: number;
  gap: number;
  widgets: Widget[];
}
export interface WidgetAction {
  id: string;
  kind: WidgetKind;
  action: "format" | "start" | "pause" | "reset" | "finish" | "change";
  value: number;
}
export function readBoard(source: unknown): Board;
export function readWidget(input: unknown): Widget;
export class DiodeWidget extends HTMLElement {
  get widget(): Widget | undefined;
  set widget(input: Widget);
}
export class DiodeBoard extends HTMLElement {
  get layout(): Board | undefined;
  set layout(source: string | Board);
  readonly tiles: DiodeWidget[];
}
declare global {
  interface HTMLElementTagNameMap {
    "diode-widget": DiodeWidget;
    "diode-board": DiodeBoard;
  }
  interface HTMLElementEventMap { "diode-action": CustomEvent<WidgetAction> }
}
