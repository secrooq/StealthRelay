#!/bin/bash
# Autonomous generator for new Stealth products
# Usage: ./create-product.sh <product_name> <badge> <description>

PRODUCT=$1
BADGE=$2
DESC=$3

if [ -z "$PRODUCT" ]; then
  echo "Usage: $0 <product_id> [badge] [description]"
  exit 1
fi

DIR="src/products/$PRODUCT"
mkdir -p "$DIR"

cat << EOL > "$DIR/README.md"
# Stealth $PRODUCT (\`src/products/$PRODUCT\`)

### Overview
$DESC

### Modular Architecture
- **Schema**: \`src/products/$PRODUCT/schema.sql\`
- **TypeScript Entry**: \`src/products/$PRODUCT/index.ts\`
- **API Endpoint**: \`src/app/api/$PRODUCT/\`
- **Dashboard**: \`src/components/Stealth${PRODUCT^}Dashboard.tsx\`
EOL

cat << EOL > "$DIR/schema.sql"
-- Database schema for Stealth $PRODUCT
CREATE TABLE IF NOT EXISTS stealth_${PRODUCT}_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  encrypted_data TEXT NOT NULL,
  iv TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
EOL

cat << EOL > "$DIR/index.ts"
export const PRODUCT_ID = '$PRODUCT';
EOL

echo "Created sovereign module structure for $PRODUCT at $DIR"
