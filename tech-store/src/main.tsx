import React from 'react'
import './index.css'

function App() {
  return (
    <div className="min-h-screen bg-background p-4">
      <h1 className="text-2xl font-bold mb-6">Tech Store</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <ProductCard />
        <ProductCard />
        <ProductCard />
        <ProductCard />
      </div>
    </div>
  )
}

function ProductCard() {
  return (
    <div className="border rounded-lg p-6 hover:shadow-lg transition-shadow">
      <h3 className="text-lg font-medium mb-2">Product Name</h3>
      <p className="text-sm text-muted-foreground mb-4">$99.99</p>
      <button className="btn-primary w-full">Add to Cart</button>
    </div>
  )
}

export default App