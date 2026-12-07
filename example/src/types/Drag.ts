/** A value being dragged through many, as `Document.startDrag` starts it. */
export type Drag = {
  /** Puts `input` in the dragged cell in place of the value before it. */
  to: (input: string) => void;
};
