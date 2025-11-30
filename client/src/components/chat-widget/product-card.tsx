import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Package } from "lucide-react";

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    price: number;
    specialPrice?: number;
    imageUrl?: string;
    stockQty: number;
    isInStock: boolean;
    categoryName?: string;
    sku: string;
  };
  onAddToCart?: (productId: string) => void;
  compact?: boolean;
}

export function ProductCard({ product, onAddToCart, compact = false }: ProductCardProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IE", {
      style: "currency",
      currency: "EUR",
    }).format(amount);
  };

  const hasDiscount = product.specialPrice && product.specialPrice < product.price;

  if (compact) {
    return (
      <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl hover-elevate">
        <div className="h-12 w-12 bg-muted rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <Package className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{product.name}</p>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-primary">
              {formatCurrency(product.specialPrice || product.price)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted-foreground line-through">
                {formatCurrency(product.price)}
              </span>
            )}
          </div>
        </div>
        {product.isInStock ? (
          <Badge variant="outline" className="border-green-500 text-green-600 text-xs shrink-0">
            In Stock
          </Badge>
        ) : (
          <Badge variant="secondary" className="text-xs shrink-0">
            Out of Stock
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Card className="overflow-hidden hover-elevate">
      <div className="aspect-square bg-muted relative overflow-hidden">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center">
            <Package className="h-12 w-12 text-muted-foreground" />
          </div>
        )}
        {hasDiscount && (
          <Badge className="absolute top-2 right-2 bg-destructive">
            Sale
          </Badge>
        )}
      </div>
      <CardContent className="p-4 space-y-3">
        <div>
          {product.categoryName && (
            <p className="text-xs text-muted-foreground uppercase tracking-wide">
              {product.categoryName}
            </p>
          )}
          <h3 className="font-semibold text-sm line-clamp-2 mt-1" title={product.name}>
            {product.name}
          </h3>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <span className="font-bold text-lg text-primary">
              {formatCurrency(product.specialPrice || product.price)}
            </span>
            {hasDiscount && (
              <span className="ml-2 text-sm text-muted-foreground line-through">
                {formatCurrency(product.price)}
              </span>
            )}
          </div>
          {product.isInStock ? (
            <Badge variant="outline" className="border-green-500 text-green-600 text-xs">
              In Stock
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-xs">
              Out of Stock
            </Badge>
          )}
        </div>
        <Button
          className="w-full"
          size="sm"
          disabled={!product.isInStock}
          onClick={() => onAddToCart?.(product.id)}
          data-testid={`button-add-to-cart-${product.sku}`}
        >
          <ShoppingCart className="h-4 w-4 mr-2" />
          Add to Cart
        </Button>
      </CardContent>
    </Card>
  );
}
