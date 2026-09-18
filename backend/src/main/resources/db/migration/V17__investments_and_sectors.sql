-- Migration V17: Investments, Sectors, Theses and Holdings

CREATE TABLE IF NOT EXISTS investment_sectors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    target_allocation_pct NUMERIC(5,2) DEFAULT 0.00 NOT NULL,
    color VARCHAR(20) DEFAULT '#3B82F6',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_investment_sectors_user_id ON investment_sectors(user_id);

CREATE TABLE IF NOT EXISTS investment_theses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sector_id UUID REFERENCES investment_sectors(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    asset_type VARCHAR(50) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    expected_return_rate NUMERIC(10,4),
    return_rate_type VARCHAR(50) DEFAULT 'TNA',
    risk_level VARCHAR(20) NOT NULL,
    liquidity_horizon VARCHAR(50) NOT NULL,
    currency_hedge VARCHAR(50),
    thesis_summary TEXT NOT NULL,
    pros TEXT,
    risks_and_cons TEXT,
    status VARCHAR(20) DEFAULT 'ACTIVE' NOT NULL,
    recommended_min_horizon_months INT DEFAULT 12,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_investment_theses_user_id ON investment_theses(user_id);
CREATE INDEX IF NOT EXISTS idx_investment_theses_sector_id ON investment_theses(sector_id);

CREATE TABLE IF NOT EXISTS portfolio_holdings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sector_id UUID REFERENCES investment_sectors(id) ON DELETE SET NULL,
    thesis_id UUID REFERENCES investment_theses(id) ON DELETE SET NULL,
    account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
    ticker VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    asset_type VARCHAR(50) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    quantity NUMERIC(18,8) NOT NULL,
    average_buy_price NUMERIC(18,4) NOT NULL,
    current_price NUMERIC(18,4) NOT NULL,
    notes TEXT,
    last_price_updated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_portfolio_holdings_user_id ON portfolio_holdings(user_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_holdings_sector_id ON portfolio_holdings(sector_id);

CREATE TABLE IF NOT EXISTS market_quotes_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source VARCHAR(50) NOT NULL,
    symbol VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    price NUMERIC(18,4) NOT NULL,
    bid_price NUMERIC(18,4),
    ask_price NUMERIC(18,4),
    currency VARCHAR(10) NOT NULL,
    variation_24h NUMERIC(8,4),
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_market_quotes_symbol ON market_quotes_cache(symbol);

-- Seed investment categories
INSERT INTO categories (name, type, icon, color) VALUES
    ('Inversiones', 'EXPENSE', 'TrendingUp', '#3B82F6'),
    ('Rendimientos e Inversiones', 'INCOME', 'TrendingUp', '#10B981')
ON CONFLICT DO NOTHING;
