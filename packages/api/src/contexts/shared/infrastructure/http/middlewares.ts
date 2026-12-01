import type { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { canAccessRestaurant } from '@services/access-control.js'

const JWT_SECRET: string = process.env.JWT_SECRET || 'super-secret-resttek-key'

export interface AuthRequest extends Request {
    user?: any
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Unauthorized: No token provided' })
        return
    }

    const tokenParts = authHeader.split(' ')
    const token = tokenParts[1]
    if (!token) {
        res.status(401).json({ error: 'Unauthorized: Malformed token' })
        return
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET)
        req.user = decoded
        next()
    } catch {
        res.status(401).json({ error: 'Unauthorized: Invalid token' })
    }
}

/**
 * Exige que el restaurante de la ruta (`req.params[paramName]`) sea el del usuario autenticado.
 * Debe ir después de `authenticate`.
 */
export const restrictToOwnRestaurant = (paramName: string) => {
    return (req: AuthRequest, res: Response, next: NextFunction): void => {
        const restaurantId = req.params[paramName] as string | undefined
        if (!canAccessRestaurant(req.user, restaurantId)) {
            res.status(403).json({ error: 'Forbidden: Insufficient permissions' })
            return
        }
        next()
    }
}

export const authorize = (roles: string[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction): void => {
        if (!req.user || !roles.includes(req.user.role)) {
            res.status(403).json({ error: 'Forbidden: Insufficient permissions' })
            return
        }
        next()
    }
}
