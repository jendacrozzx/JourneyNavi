// Trip budget defaults and report calculations.

export const DEFAULT_BUDGETS = {
  transport: 10000,
  accommodation: 30000,
  foodAndActivities: 20000
};

export const BUDGET_FIELDS = [
  { key: 'transport', label: 'Transport', min: 500, max: 200000, step: 1000 },
  { key: 'accommodation', label: 'Accommodation', min: 1000, max: 500000, step: 2000 },
  { key: 'foodAndActivities', label: 'Food & Activities', min: 1000, max: 300000, step: 1000 }
];

export function calculateTotalBudget(budgets) {
  return (
    (budgets.transport || 0) +
    (budgets.accommodation || 0) +
    (budgets.foodAndActivities || 0)
  );
}

export function calculateTotalSpent(itinerary) {
  return itinerary.reduce(
    (acc, stop) => ({
      transport: acc.transport + (stop.info?.transitCost || 0),
      accommodation: acc.accommodation + (stop.spend?.accommodation || 0),
      foodAndActivities: acc.foodAndActivities + (stop.spend?.foodAndActivities || 0)
    }),
    { transport: 0, accommodation: 0, foodAndActivities: 0 }
  );
}

export function calculateTotalEstimatedCost(totalSpent) {
  return (
    (totalSpent.transport || 0) +
    (totalSpent.accommodation || 0) +
    (totalSpent.foodAndActivities || 0)
  );
}

export function calculateBalance(budget, spent) {
  return (budget || 0) - (spent || 0);
}
