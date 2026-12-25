import React from 'react';
import {
  BUDGET_FIELDS,
  calculateBalance,
  calculateTotalEstimatedCost
} from '../utils/budget';

// Financial report shown in the "Journey Financial Report" modal.
export default function BudgetReport({ totalBudget, totalSpent, budgets }) {
  const totalEstimatedCost = calculateTotalEstimatedCost(totalSpent);

  return (
    <div className="clean-modal-body" style={{ padding: '20px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
          <span className="micro-label">Total Allocated Capital</span>
          <h2 style={{ color: '#1e293b', margin: '5px 0' }}>Rs. {totalBudget.toLocaleString()}</h2>
        </div>
        <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
          <span className="micro-label">Total Estimated Cost</span>
          <h2 style={{ color: '#b91c1c', margin: '5px 0' }}>Rs. {totalEstimatedCost.toLocaleString()}</h2>
        </div>
      </div>

      <label className="micro-label" style={{ marginBottom: '10px', display: 'block' }}>Category Breakdown</label>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {BUDGET_FIELDS.map((cat) => {
          const budget = budgets[cat.key] || 0;
          const spent = totalSpent[cat.key] || 0;
          const balance = calculateBalance(budget, spent);

          return (
            <div key={cat.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
              <strong style={{ width: '120px' }}>{cat.label}</strong>
              <div style={{ textAlign: 'center', fontSize: '0.85rem' }}>
                <span style={{ color: '#64748b' }}>Budget: </span>Rs. {budget.toLocaleString()}<br/>
                <span style={{ color: '#b91c1c' }}>Spent: </span>Rs. {spent.toLocaleString()}
              </div>
              <div style={{ width: '100px', textAlign: 'right', fontWeight: 'bold', color: balance >= 0 ? '#10b981' : '#ef4444' }}>
                {balance >= 0 ? 'Left: ' : 'Over: '} Rs. {Math.abs(balance).toLocaleString()}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
