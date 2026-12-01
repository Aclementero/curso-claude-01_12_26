import { __decorate } from "tslib";
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../../auth/auth.service';
let LoginComponent = class LoginComponent {
    authService = inject(AuthService);
    router = inject(Router);
    email = '';
    password = '';
    error = signal(null);
    loading = signal(false);
    async onSubmit() {
        this.error.set(null);
        this.loading.set(true);
        try {
            await this.authService.login(this.email, this.password);
            this.router.navigate(['/']);
        }
        catch {
            this.error.set('Credenciales inválidas. Inténtalo de nuevo.');
        }
        finally {
            this.loading.set(false);
        }
    }
};
LoginComponent = __decorate([
    Component({
        selector: 'app-login',
        standalone: true,
        imports: [FormsModule, LucideAngularModule],
        templateUrl: './login.component.html',
        styleUrl: './login.component.css'
    })
], LoginComponent);
export { LoginComponent };
