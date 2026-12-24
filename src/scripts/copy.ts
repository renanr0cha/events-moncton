for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  const label = button.textContent;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy!);
    } catch {
      // No clipboard access: select the address so that it can be copied by hand.
      const code = button.closest("li")?.querySelector("code");
      if (code) getSelection()?.selectAllChildren(code);
      return;
    }
    button.textContent = button.dataset.done!;
    button.setAttribute("aria-live", "polite");
    setTimeout(() => (button.textContent = label), 2500);
  });
}
