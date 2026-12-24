import type { ReactNode } from "react";

import { archivo } from "@/lib/fonts";

/** Loads the website's typeface for the admin's page titles (--font-title in admin-theme.scss). */
export function TitleFont({ children }: { children: ReactNode }) {
  return (
    <>
      {/* As HTML: React would escape the quotes around the font names in the server's page. */}
      <style dangerouslySetInnerHTML={{ __html: `:root { --font-title: ${archivo.style.fontFamily}; }` }} />
      {children}
    </>
  );
}
