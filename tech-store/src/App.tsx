import React, { useState } from 'react'
import './index.css'

interface Product {
  id: string
  name: string
  price: number
  image: string
}

interface ProductCardProps {
  product: Product
  onAddToCart: (product: Product) => void
}

const ProductCard: React.FC<ProductCardProps> = ({ product, onAddToCart }) => {
  return (
    <div className="border rounded-lg p-6 hover:shadow-lg transition-shadow w-full max-w-sm">
      <img
        src={product.image}
        alt={product.name}
        className="h-48 w-full object-cover rounded-md mb-4"
      />
      <h3 className="text-lg font-medium mb-2">{product.name}</h3>
      <p className="text-primary mb-4">${product.price.toFixed(2)}</p>
      <button
        onClick={() => onAddToCart(product)}
        className="btn-primary w-full mt-4"
      >
        Add to Cart
      </button>
    </div>
  )
}

const ProductsGrid: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([])
  const [cart, setCart] = useState<Product[]>([])

  const addToCart = (product: Product) => {
    setCart([...cart, product])
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onAddToCart={addToCart}
        />
      ))}
    </div>
  )
}

function App() {
  return (
    <div className="min-h-screen bg-background p-4">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tighter">Tech Store</h1>
        <p className="text-muted-foreground">Browse and shop for the latest tech products</p>
      </header>

      <ProductsGrid />

      <footer className="mt-12 pt-8 border-t">
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} Tech Store. All rights reserved.
        </p>
      </footer>
    </div>
  )
}

export default App