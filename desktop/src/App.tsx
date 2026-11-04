import './App.css';
import { ThemeProvider } from './services/theme.context';
import { AuthProvider } from './services/auth.context';
import AppRoutes from './routes';
import { TitleBar } from './components/ui/TitleBar';

export function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <div className="vital-window">
                    <TitleBar />
                    <div className="vital-window-content">
                        <AppRoutes />
                    </div>
                </div>
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;
