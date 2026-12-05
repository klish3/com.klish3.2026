/** Moves keyboard focus to the hand-off link on the end card, if there is one. */
export const focusHandOff = (): void => {
  const link = document
    .querySelector("[data-handoff]")
    ?.closest<HTMLElement>("a");
  link?.focus();
};
