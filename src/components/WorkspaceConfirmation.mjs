export function confirmWorkspaceAction(message, { danger = false } = {}) {
  const dialog = document.querySelector("#workspaceConfirmation");
  if (dialog.open) return Promise.resolve(false);
  dialog.querySelector("#workspaceConfirmationText").textContent = message;
  const confirmButton = dialog.querySelector('[value="confirm"]');
  confirmButton.classList.toggle("danger", danger);
  dialog.returnValue = "";
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "confirm"), { once: true });
    dialog.showModal();
  });
}
