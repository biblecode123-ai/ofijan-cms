import { describe, expect, it } from "vitest";
import {
  adminSidebarConfig,
  encoderSidebarConfig,
  studentSidebarConfig,
  teacherSidebarConfig,
  promoterSidebarConfig,
  findDuplicateSidebarRoutes,
} from "../sidebar-config";

describe("sidebar navigation configuration", () => {
  it.each([
    ["admin", adminSidebarConfig],
    ["encoder", encoderSidebarConfig],
    ["student", studentSidebarConfig],
    ["teacher", teacherSidebarConfig],
    ["promoter", promoterSidebarConfig],
  ])("%s navigation has no duplicate leaf routes", (_role, config) => {
    expect(findDuplicateSidebarRoutes(config)).toEqual([]);
  });

  it("keeps admin navigation focused on the admin workspace and Short Notes", () => {
    const adminTitles = adminSidebarConfig.flatMap(section =>
      section.groups.flatMap(group => group.items.flatMap(item => [item.title, ...(item.children ?? []).map(child => child.title)]))
    );
    expect(adminTitles).not.toContain("Blogs");
    expect(adminTitles).not.toContain("Newsletter");
    expect(adminTitles).not.toContain("Telegram Challenges");
    expect(adminTitles).not.toContain("Telegram Users");
    expect(adminTitles).not.toContain("Study Materials");
    expect(adminTitles).not.toContain("Teacher");
    expect(adminTitles).toContain("Short Notes");
  });

  it("detects duplicate routes across separate menu groups", () => {
    const duplicateConfig = [
      {
        groups: [
          {
            title: "First",
            items: [{ title: "One", href: "/admin/example", icon: adminSidebarConfig[0].groups[0].items[0].icon }],
          },
        ],
      },
      {
        groups: [
          {
            title: "Second",
            items: [{ title: "Two", href: "/admin/example", icon: adminSidebarConfig[0].groups[0].items[0].icon }],
          },
        ],
      },
    ];

    expect(findDuplicateSidebarRoutes(duplicateConfig)).toEqual(["/admin/example"]);
  });
});
