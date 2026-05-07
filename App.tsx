/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import MateriList from './components/MateriList';
import Attendance from './components/Attendance';
import Schedule from './components/Schedule';
import Progress from './components/Progress';
import Certificate from './components/Certificate';
import Login from './components/Login';
import { Role, View } from './types';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [role, setRole] = useState<Role>('murid');
  const [activeView, setActiveView] = useState<View>('dashboard');
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      setRole(parsedUser.role);
      setIsLoggedIn(true);
    }
    setLoading(false);
  }, []);

  const handleLogin = (userData: any) => {
    setUser(userData);
    setRole(userData.role);
    setIsLoggedIn(true);
    setActiveView('dashboard');
    localStorage.setItem('user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setUser(null);
    localStorage.removeItem('user');
  };

  if (loading) return null;

  if (!isLoggedIn) {
    return <Login onLogin={handleLogin} />;
  }

  const renderView = () => {
    switch (activeView) {
      case 'dashboard': return <Dashboard role={role} user={user} setActiveView={setActiveView} />;
      case 'materi': return <MateriList role={role} />;
      case 'absensi': return <Attendance role={role} user={user} />;
      case 'jadwal': return <Schedule role={role} />;
      case 'progress': return <Progress />;
      case 'certificate': return <Certificate />;
      default: return <Dashboard role={role} user={user} setActiveView={setActiveView} />;
    }
  };

  return (
    <div className="flex font-sans bg-[#F8FAFC]">
      <Sidebar 
        role={role} 
        user={user}
        activeView={activeView} 
        setActiveView={setActiveView} 
        onLogout={handleLogout}
      />
      <div className="flex-1 h-screen overflow-y-auto">
        {renderView()}
      </div>
    </div>
  );
}
