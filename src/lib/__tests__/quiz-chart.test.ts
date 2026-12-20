import { describe, expect, it } from "vitest";
import { barLayout, chartColor, formatChartValue, lineLayout, niceScale, pieLayout, plotBox, type QuizChartSpec } from "../quiz-chart";

const chart: QuizChartSpec = {
  type: "bar",
  labels: ["Jan", "Feb", "Mar"],
  series: [
    { name: "A", values: [10, 20, 30] },
    { name: "B", values: [5, -5, 15] },
  ],
};

describe("quiz chart geometry", () => {
  it("picks round axis steps that include zero", () => {
    expect(niceScale(3, 97)).toEqual({ min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] });
    expect(niceScale(-12, 30).ticks[0]).toBeLessThanOrEqual(-12);
    expect(niceScale(5, 5).max).toBeGreaterThan(0);
  });

  it("lays out grouped bars with a 2px gap and negative bars below the baseline", () => {
    const box = plotBox(640, 300, chart);
    const { bars, baseline, categories } = barLayout(chart, box);
    expect(bars).toHaveLength(6);
    expect(bars[1].x - (bars[0].x + bars[0].width)).toBeCloseTo(2);
    const negative = bars.find((b) => b.value === -5)!;
    expect(negative.y).toBeCloseTo(baseline);
    expect(negative.height).toBeGreaterThan(0);
    expect(bars[2].height).toBeGreaterThan(bars[0].height);
    expect(categories.map((c) => c.label)).toEqual(["Jan", "Feb", "Mar"]);
    bars.forEach((b) => {
      expect(b.x).toBeGreaterThanOrEqual(box.left);
      expect(b.x + b.width).toBeLessThanOrEqual(640 - box.right);
    });
  });

  it("draws one path per line series across the plot", () => {
    const box = plotBox(640, 300, chart);
    const { lines } = lineLayout({ ...chart, type: "line" }, box);
    expect(lines).toHaveLength(2);
    expect(lines[0].points[0].x).toBe(box.left);
    expect(lines[0].points[2].x).toBe(640 - box.right);
    expect(lines[0].path.startsWith("M")).toBe(true);
  });

  it("splits a pie by share and skips zero slices", () => {
    const slices = pieLayout({ type: "pie", labels: ["x", "y", "z"], series: [{ name: "s", values: [1, 3, 0] }] }, 100, 100, 80);
    expect(slices.map((s) => Math.round(s.percent))).toEqual([25, 75]);
    expect(slices[0].color).toBe(chartColor(0));
    expect(pieLayout({ type: "pie", labels: ["x"], series: [{ name: "s", values: [0] }] }, 0, 0, 10)).toEqual([]);
    // A single slice still draws (just short of a full circle).
    expect(pieLayout({ type: "pie", labels: ["x"], series: [{ name: "s", values: [4] }] }, 0, 0, 10)[0].path).toContain("A");
  });

  it("formats values for labels", () => {
    expect(formatChartValue(1200)).toBe("1,200");
    expect(formatChartValue(0.1 + 0.2)).toBe("0.3");
  });
});
