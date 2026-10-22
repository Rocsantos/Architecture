import React, { useState } from 'react';
import './App.css';
import { ThemeProvider } from './services/theme.context';
import { AuthProvider, useAuth } from './services/auth.context';
import LoginPage from './pages/auth/login';
import { AppRoutes } from './routes';

const AppContent: React.FC = () => {
    const { isAuthenticated, isLoading } = useAuth();
    const [currentView, setCurrentView] = useState<string>('dashboard');

    if (isLoading) {
        return (
            <div className="loading-splash-screen">
                <div className="loading-spinner-ring" />
                <span className="loading-text">Iniciando Vital Arquitetura...</span>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <LoginPage onSuccess={() => setCurrentView('dashboard')} />;
    }

    return <AppRoutes currentRoute={currentView} onNavigate={setCurrentView} />;
};

export function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <AppContent />
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;
