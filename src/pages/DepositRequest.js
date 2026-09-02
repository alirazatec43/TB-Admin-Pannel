import React, { useState, useEffect } from 'react';
import { db } from '../firebase/config';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { ExternalLink, Check, X } from 'lucide-react';

export default function DepositRequest() {
  const [deposits, setDeposits] = useState([]);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'depositRequests'), (snapshot) => {
      setDeposits(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsubscribe();
  }, []);

  const updateStatus = async (id, status) => {
    await updateDoc(doc(db, 'depositRequests', id), { status });
  };

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-slate-100">
      <h1 className="text-2xl font-bold mb-6">Deposit Requests Monitoring</h1>
      <div className="overflow-x-auto bg-slate-800 rounded-xl border border-slate-700">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400 text-sm">
              <th className="p-4">User</th>
              <th className="p-4">Amount</th>
              <th className="p-4">Method</th>
              <th className="p-4">Receipt</th>
              <th className="p-4">Status</th>
              <th className="p-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {deposits.map((item) => (
              <tr key={item.id} className="hover:bg-slate-750 transition-colors">
                <td className="p-4">
                  <div className="font-medium">{item.userName || 'User'}</div>
                  <div className="text-xs text-slate-400">{item.userId}</div>
                </td>
                <td className="p-4 font-semibold text-indigo-400">RS {item.amount}</td>
                <td className="p-4">{item.method}</td>
                <td className="p-4">
                  {item.receiptUrl ? (
                    <button
                      onClick={() => setSelectedReceipt(item.receiptUrl)}
                      className="flex items-center gap-1 text-indigo-400 hover:underline text-sm"
                    >
                      View Receipt <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  ) : <span className="text-slate-500 text-xs">No Receipt</span>}
                </td>
                <td className="p-4">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    item.status === 'APPROVED' ? 'bg-emerald-500/20 text-emerald-400' :
                    item.status === 'REJECTED' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {item.status}
                  </span>
                </td>
                <td className="p-4">
                  <div className="flex gap-2">
                    <button onClick={() => updateStatus(item.id, 'APPROVED')} className="p-1.5 bg-emerald-600 rounded hover:bg-emerald-500">
                      <Check className="w-4 h-4" />
                    </button>
                    <button onClick={() => updateStatus(item.id, 'REJECTED')} className="p-1.5 bg-rose-600 rounded hover:bg-rose-500">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedReceipt && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={() => setSelectedReceipt(null)}>
          <img src={selectedReceipt} alt="Receipt" className="max-w-2xl max-h-[85vh] rounded-lg object-contain" />
        </div>
      )}
    </div>
  );
}