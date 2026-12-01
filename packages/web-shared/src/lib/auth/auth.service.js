import { __decorate } from "tslib";
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../tokens';
import { AuthStore } from './auth.store';
let AuthService = class AuthService {
    http = inject(HttpClient);
    store = inject(AuthStore);
    router = inject(Router);
    apiUrl = inject(API_URL);
    async login(email, password) {
        const response = await firstValueFrom(this.http.post(`${this.apiUrl}/auth/login`, { email, password }));
        this.store.setSession(response.token, response.employee);
    }
    async register(firstName, lastName, email, password) {
        const response = await firstValueFrom(this.http.post(`${this.apiUrl}/auth/register`, {
            firstName,
            lastName,
            email,
            password
        }));
        this.store.setSession(response.token, response.employee);
    }
    logout() {
        this.store.clearSession();
        this.router.navigate(['/login']);
    }
};
AuthService = __decorate([
    Injectable({ providedIn: 'root' })
], AuthService);
export { AuthService };
