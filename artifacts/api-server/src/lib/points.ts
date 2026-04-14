export const ACTION_POINTS: Record<string, number> = {
  "Waste Recycling": 50,
  "Tree Plantation": 120,
  "Bicycle/Walking Commute": 40,
  "Electricity Saving Proof": 60,
  "Plastic Cleanup Drive": 90,
  "Water Conservation": 70,
};

export function pointsForAction(type: string) {
  return ACTION_POINTS[type] ?? 25;
}

export function nextThreshold(points: number) {
  if (points < 500) return 500;
  if (points < 1000) return 1000;
  if (points < 2000) return 2000;
  if (points < 3000) return 3000;
  return points;
}

export function certificateProgress(points: number) {
  const next = nextThreshold(points);
  if (next === points) return 100;
  const previous = next === 500 ? 0 : next === 1000 ? 500 : next === 2000 ? 1000 : 2000;
  return Math.min(100, Math.round(((points - previous) / (next - previous)) * 100));
}
