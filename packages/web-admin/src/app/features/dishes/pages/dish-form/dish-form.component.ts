import { Component, inject, OnInit, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { DishStore } from '../../store/dish.store'
import { DishService } from '../../services/dish.service'
import { IngredientStore } from '../../../ingredients/store/ingredient.store'
import type { CreateDishDto, DishCategory } from '../../models/dish.model'

// Mensajes del formulario en español, compartidos por la validación del cliente
// y por los errores que devuelve la API.
const DISH_FORM_MESSAGES = {
  nameRequired: 'El nombre del plato es obligatorio.',
  pricePositive: 'El precio debe ser mayor que 0.',
  saveFailed: 'No se pudo guardar el plato. Inténtalo de nuevo.'
} as const

@Component({
  selector: 'app-dish-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './dish-form.component.html',
  styleUrl: './dish-form.component.css'
})
export class DishFormComponent implements OnInit {
  private readonly store = inject(DishStore)
  private readonly service = inject(DishService)
  readonly ingredientStore = inject(IngredientStore)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)

  isEditing = false
  dishId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)
  fieldErrors = signal<{ name?: string; price?: string }>({})
  ingredientErrors = signal<{ ingredient?: string; quantity?: string }>({})
  // Texto para la región role="status": anuncia los cambios a tecnologías de apoyo.
  announcement = signal('')

  categories: DishCategory[] = ['entrante', 'principal', 'postre', 'bebida']

  form: CreateDishDto = {
    name: '',
    description: null,
    price: 0,
    category: 'principal',
    available: true,
    ingredients: []
  }

  newIngredientId = ''
  newIngredientQty = 1

  get pageTitle(): string {
    return this.isEditing ? 'Editar plato' : 'Nuevo plato'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/dishes`
  }

  getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      'entrante': 'Entrante',
      'principal': 'Principal',
      'postre': 'Postre',
      'bebida': 'Bebida'
    }
    return labels[category] ?? category
  }

  ngOnInit(): void {
    this.restaurantId = this.route.parent?.snapshot.params['restaurantId'] ?? ''
    const id = this.route.snapshot.paramMap.get('id')

    if (this.restaurantId) {
      this.ingredientStore.loadByRestaurant(this.restaurantId)
    }

    if (id && this.restaurantId) {
      this.isEditing = true
      this.dishId = id
      this.loadDish()
    }
  }

  private async loadDish(): Promise<void> {
    this.loading.set(true)
    try {
      const dish = await firstValueFrom(this.service.getById(this.restaurantId, this.dishId!))
      this.form = {
        name: dish.name,
        description: dish.description,
        price: dish.price,
        category: dish.category,
        available: dish.available,
        ingredients: [...dish.ingredients]
      }
    } catch {
      this.error.set('No se pudo cargar el plato.')
    } finally {
      this.loading.set(false)
    }
  }

  addIngredient(): void {
    const errors: { ingredient?: string; quantity?: string } = {}
    if (!this.newIngredientId) {
      errors.ingredient = 'Selecciona un ingrediente.'
    }
    if (!(Number(this.newIngredientQty) > 0)) {
      errors.quantity = 'La cantidad debe ser mayor que 0.'
    }
    this.ingredientErrors.set(errors)
    if (Object.keys(errors).length > 0) {
      document.getElementById(errors.ingredient ? 'dish-new-ingredient' : 'dish-new-ingredient-qty')?.focus()
      return
    }

    const exists = this.form.ingredients.find(i => i.ingredientId === this.newIngredientId)
    if (exists) return

    const name = this.getIngredientName(this.newIngredientId)
    this.form.ingredients = [
      ...this.form.ingredients,
      { ingredientId: this.newIngredientId, quantity: this.newIngredientQty }
    ]
    this.announcement.set(`${name} añadido`)
    this.newIngredientId = ''
    this.newIngredientQty = 1
    this.ingredientErrors.set({})
  }

  removeIngredient(ingredientId: string): void {
    const name = this.getIngredientName(ingredientId)
    this.form.ingredients = this.form.ingredients.filter(i => i.ingredientId !== ingredientId)
    this.announcement.set(`${name} eliminado`)
    // El botón desaparece con el ingrediente: el foco vuelve al selector para no perderlo.
    document.getElementById('dish-new-ingredient')?.focus()
  }

  getIngredientName(ingredientId: string): string {
    const ingredient = this.ingredientStore.ingredients().find(i => i.id === ingredientId)
    return ingredient ? `${ingredient.name} (${ingredient.unit})` : ingredientId
  }

  // Validación en el cliente. Devuelve true si el formulario es válido.
  validate(): boolean {
    const errors: { name?: string; price?: string } = {}
    if (!this.form.name?.trim()) {
      errors.name = DISH_FORM_MESSAGES.nameRequired
    }
    if (!(Number(this.form.price) > 0)) {
      errors.price = DISH_FORM_MESSAGES.pricePositive
    }
    this.fieldErrors.set(errors)
    return Object.keys(errors).length === 0
  }

  async onSubmit(): Promise<void> {
    this.error.set(null)
    if (!this.validate()) {
      const errors = this.fieldErrors()
      const count = Object.keys(errors).length
      this.error.set(count === 1
        ? 'Revisa el error del formulario.'
        : `Revisa los ${count} errores del formulario.`)
      // El primer campo con error en orden de formulario recibe el foco.
      document.getElementById(errors.name ? 'dish-name' : 'dish-price')?.focus()
      return
    }
    this.loading.set(true)
    try {
      if (this.isEditing && this.dishId) {
        await this.store.update(this.restaurantId, this.dishId, this.form)
      } else {
        await this.store.create(this.restaurantId, this.form)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'dishes'])
    } catch (err: any) {
      // Los errores de la API llegan en inglés y de uno en uno: se traducen al campo afectado.
      const code = err?.error?.error
      if (code === 'DishNameRequiredError') {
        this.fieldErrors.set({ name: DISH_FORM_MESSAGES.nameRequired })
      } else if (code === 'InvalidPriceError') {
        this.fieldErrors.set({ price: DISH_FORM_MESSAGES.pricePositive })
      } else {
        this.error.set(DISH_FORM_MESSAGES.saveFailed)
      }
    } finally {
      this.loading.set(false)
    }
  }
}
