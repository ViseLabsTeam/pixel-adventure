import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { abilities, classes } from "@umbral/content";
import type { PlayerView } from "@umbral/protocol";
import { SkillBar } from "./skill-bar";

function skills(
  classId: PlayerView["classId"],
  resource: number,
  disabled = false,
) {
  return renderToStaticMarkup(
    <SkillBar
      player={{ classId, resource } as PlayerView}
      selected="basic"
      select={() => {}}
      disabled={disabled}
    />,
  );
}

describe("ataques desde el control", () => {
  it.each(Object.keys(classes) as PlayerView["classId"][])(
    "muestra tres botones con iconos distintos para %s",
    (classId) => {
      const html = skills(classId, 300);
      const buttons = html.match(/<button .*?<\/button>/g)!;
      expect(buttons).toHaveLength(3);
      expect(buttons[0]).toContain(classes[classId].attack);
      expect(buttons[0]).toContain('aria-pressed="true"');
      expect(buttons[1]).toContain(abilities[classId].special);
      expect(buttons[2]).toContain(abilities[classId].ultimate);
      expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
      const icons = html.match(/<svg .*?<\/svg>/g)!;
      expect(new Set(icons).size).toBe(3);
    },
  );
  it("respeta el recurso disponible y bloquea cambios si la acción ya está en curso", () => {
    expect(skills("druid", 99).match(/disabled=/g)).toHaveLength(2);
    expect(skills("druid", 100).match(/disabled=/g)).toHaveLength(1);
    expect(skills("druid", 300)).not.toContain("disabled=");
    expect(skills("druid", 300, true).match(/disabled=/g)).toHaveLength(3);
  });
});
