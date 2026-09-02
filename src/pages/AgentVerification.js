import React, { useState, useEffect } from 'react';
import { db } from '../firebase/config';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { Eye, CheckCircle, XCircle, ShieldCheck } from 'lucide-react';
import { getCloudinaryUrl } from '../utils/CloudinaryHelper';

export default function AgentVerification() {
  const [agents, setAgents] = useState([]);
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'users'), (snapshot) => {
      const data = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(user => user.role === 'agent' || user.isAgentRequest === true);
      setAgents(data);
    });
    return () => unsubscribe();
  }, []);

  const handleStatusChange = async (userId, newStatus) => {
    await updateDoc(doc(db, 'users', userId), { agentStatus: newStatus });
  };

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-slate-100">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldCheck className="text-indigo-400" /> Agent Verification Center
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {agents.map((agent) => (
          <div key={agent.id} className="bg-slate-800 rounded-xl p-5 border border-slate-700 shadow-lg">
            <div className="flex items-center gap-4 mb-4">
              <img
                src={getCloudinaryUrl(agent.profilePic)}
                alt="Agent"
                className="w-16 h-16 rounded-full object-cover border-2 border-indigo-500 cursor-pointer"
                onClick={() => setSelectedImage(getCloudinaryUrl(agent.profilePic))}
              />
              <div>
                <h3 className="font-semibold text-lg">{agent.userName || agent.name || 'Unnamed Agent'}</h3>
                <p className="text-sm text-slate-400">{agent.email}</p>
                <span className={`text-xs px-2 py-0.5 rounded-full mt-1 inline-block ${
                  agent.agentStatus === 'APPROVED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                }`}>
                  {agent.agentStatus || 'PENDING'}
                </span>
              </div>
            </div>

            <div className="space-y-2 mb-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">CNIC Number:</span>
                <span>{agent.cnicNumber || 'N/A'}</span>
              </div>
            </div>

            {/* Document Previews */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              <div className="relative group cursor-pointer" onClick={() => setSelectedImage(getCloudinaryUrl(agent.cnicFront))}>
                <img src={getCloudinaryUrl(agent.cnicFront)} alt="CNIC Front" className="h-20 w-full object-cover rounded-lg border border-slate-600" />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-lg">
                  <Eye className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="relative group cursor-pointer" onClick={() => setSelectedImage(getCloudinaryUrl(agent.cnicBack))}>
                <img src={getCloudinaryUrl(agent.cnicBack)} alt="CNIC Back" className="h-20 w-full object-cover rounded-lg border border-slate-600" />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-lg">
                  <Eye className="w-5 h-5 text-white" />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => handleStatusChange(agent.id, 'APPROVED')}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1"
              >
                <CheckCircle className="w-4 h-4" /> Approve
              </button>
              <button
                onClick={() => handleStatusChange(agent.id, 'REJECTED')}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1"
              >
                <XCircle className="w-4 h-4" /> Reject
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Image View Modal */}
      {selectedImage && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={selectedImage} alt="Enlarged Document" className="max-w-full max-h-[85vh] rounded-lg object-contain" />
            <p className="text-center text-slate-400 text-sm mt-2">Click anywhere to close</p>
          </div>
        </div>
      )}
    </div>
  );
}