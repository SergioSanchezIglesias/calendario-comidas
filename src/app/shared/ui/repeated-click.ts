/**
 * Click handler for submit buttons: cancels the second and later clicks of a double click, so they
 * do not submit the form again. A save can finish between both clicks, when disabling the button
 * while saving is no longer enough. Keyboard activation (`detail` 0) and single clicks pass.
 */
export function ignoreRepeatedClick(event: MouseEvent): void {
  if (event.detail > 1) event.preventDefault();
}
