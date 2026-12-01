import { __decorate } from "tslib";
import { Injectable, signal, computed } from '@angular/core';
let AuthStore = class AuthStore {
    _token = signal(typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : null);
    _user = signal(typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem('auth_user') || 'null') : null);
    token = this._token.asReadonly();
    user = this._user.asReadonly();
    isAuthenticated = computed(() => this._token() !== null);
    userRole = computed(() => this._user()?.role ?? null);
    setSession(token, user) {
        localStorage.setItem('auth_token', token);
        localStorage.setItem('auth_user', JSON.stringify(user));
        this._token.set(token);
        this._user.set(user);
    }
    clearSession() {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        this._token.set(null);
        this._user.set(null);
    }
};
AuthStore = __decorate([
    Injectable({ providedIn: 'root' })
], AuthStore);
export { AuthStore };
