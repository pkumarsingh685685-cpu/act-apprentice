import React from "react";
import { toast } from "sonner";

export async function triggerPrint({
  contentRef,
  documentTitle,
  onAfterPrint,
}: {
  contentRef: React.RefObject<HTMLDivElement | null>;
  documentTitle: string;
  onAfterPrint?: () => void;
}) {
  const element = contentRef.current;
  if (!element) {
    toast.error("Nothing to print!");
    return;
  }

  try {
    // Clean up any stale print container if an earlier print was interrupted
    const existing = document.getElementById("print-container");
    if (existing) existing.remove();

    // 1. Create a print container directly under body
    const printContainer = document.createElement("div");
    printContainer.id = "print-container";

    // 2. Clone the element to preserve all styles and inline attributes
    const clone = element.cloneNode(true) as HTMLElement;
    clone.classList.remove("hidden");
    clone.style.display = "block";
    printContainer.appendChild(clone);

    // 3. Append to body so it gets picked up by global print styles
    document.body.appendChild(printContainer);

    // 4. Save original tab title and set custom title for PDF filename
    const originalTitle = document.title;
    document.title = documentTitle;

    // 5. Add custom printing mode class to body
    document.body.classList.add("printing-mode");

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      window.removeEventListener("afterprint", cleanup);
      document.body.classList.remove("printing-mode");
      printContainer.remove();
      document.title = originalTitle;

      // Execute print callback (e.g., prompt for DAR position registration)
      if (onAfterPrint) {
        onAfterPrint();
      }
    };

    window.addEventListener("afterprint", cleanup, { once: true });

    // 6. Wait a paint frame so cloned <style> blocks and images are parsed before triggering print
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    // 7. Trigger native print dialog
    window.print();

    // 8. Fallback cleanup in case afterprint does not fire in sandboxed environments
    setTimeout(cleanup, 1500);
  } catch (err) {
    console.error("Print helper error:", err);
    toast.error("Fidelity printing failed. Try opening the app in a new tab!");
  }
}
