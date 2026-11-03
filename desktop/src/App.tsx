import './App.css';
import { ThemeProvider } from './services/theme.context';
import { AuthProvider } from './services/auth.context';
import AppRoutes from './routes';

export function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <AppRoutes />
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;
