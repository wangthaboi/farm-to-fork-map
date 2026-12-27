-- AskKisan (farm-to-fork-map) for Supabase: all tables, then their records. Made by backend/app/supabase_sql.py.
-- Paste all of it into the SQL Editor of an EMPTY project and run it once.
-- It is one transaction: if anything fails, for example because a table already exists, nothing is changed.

BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 0001

CREATE TABLE districts (
    id INTEGER NOT NULL, 
    name VARCHAR(100) NOT NULL, 
    state VARCHAR(100) NOT NULL, 
    lat FLOAT NOT NULL, 
    lng FLOAT NOT NULL, 
    mapping BOOLEAN NOT NULL, 
    PRIMARY KEY (id)
);

CREATE INDEX ix_districts_state ON districts (state);

CREATE TABLE drivers (
    id SERIAL NOT NULL, 
    name VARCHAR(120) NOT NULL, 
    vehicle_type VARCHAR(60) NOT NULL, 
    capacity_kg FLOAT, 
    refrigerated BOOLEAN NOT NULL, 
    areas TEXT, 
    about TEXT, 
    consent BOOLEAN NOT NULL, 
    phone VARCHAR(20), 
    licence_no VARCHAR(40), 
    registration_no VARCHAR(20), 
    PRIMARY KEY (id)
);

CREATE TABLE settings (
    key VARCHAR(40) NOT NULL, 
    value VARCHAR(200) NOT NULL, 
    PRIMARY KEY (key)
);

CREATE TABLE users (
    id SERIAL NOT NULL, 
    email VARCHAR(190) NOT NULL, 
    name VARCHAR(120) NOT NULL, 
    role VARCHAR(20) NOT NULL, 
    organisation VARCHAR(160), 
    phone VARCHAR(20), 
    password_hash VARCHAR(255) NOT NULL, 
    email_alerts BOOLEAN NOT NULL, 
    sms_alerts BOOLEAN NOT NULL, 
    active BOOLEAN NOT NULL, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (email)
);

CREATE TABLE alerts (
    id SERIAL NOT NULL, 
    user_id INTEGER NOT NULL, 
    channel VARCHAR(10) NOT NULL, 
    subject VARCHAR(200) NOT NULL, 
    body TEXT NOT NULL, 
    status VARCHAR(10) NOT NULL, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_alerts_status ON alerts (status);

CREATE TABLE login_sessions (
    token_hash VARCHAR(64) NOT NULL, 
    user_id INTEGER NOT NULL, 
    expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (token_hash), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE prices (
    id SERIAL NOT NULL, 
    product VARCHAR(100) NOT NULL, 
    level VARCHAR(20) NOT NULL, 
    price FLOAT NOT NULL, 
    unit VARCHAR(10) NOT NULL, 
    on_date DATE NOT NULL, 
    district_id INTEGER, 
    place VARCHAR(160), 
    source VARCHAR(200), 
    feed_key VARCHAR(64), 
    PRIMARY KEY (id), 
    FOREIGN KEY(district_id) REFERENCES districts (id), 
    UNIQUE (feed_key)
);

CREATE INDEX ix_prices_on_date ON prices (on_date);

CREATE INDEX ix_prices_product ON prices (product);

CREATE TABLE profiles (
    id SERIAL NOT NULL, 
    owner_id INTEGER, 
    status VARCHAR(20) NOT NULL, 
    type VARCHAR(30) NOT NULL, 
    name VARCHAR(160) NOT NULL, 
    district_id INTEGER NOT NULL, 
    block VARCHAR(100), 
    village VARCHAR(100), 
    lat FLOAT NOT NULL, 
    lng FLOAT NOT NULL, 
    location_approximate BOOLEAN NOT NULL, 
    description TEXT, 
    head_name VARCHAR(120), 
    head_title VARCHAR(60), 
    member_count INTEGER, 
    established_year INTEGER, 
    capacity_value FLOAT, 
    capacity_unit VARCHAR(40), 
    productivity TEXT, 
    logistics TEXT, 
    services TEXT, 
    certifications TEXT, 
    website VARCHAR(300), 
    other JSON NOT NULL, 
    contact_phone VARCHAR(20), 
    contact_email VARCHAR(190), 
    source VARCHAR(200), 
    source_url VARCHAR(500), 
    checked_on DATE, 
    submission JSON, 
    review_token VARCHAR(32), 
    review_note TEXT, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(district_id) REFERENCES districts (id), 
    FOREIGN KEY(owner_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX ix_profiles_review_token ON profiles (review_token);

CREATE INDEX ix_profiles_status ON profiles (status);

CREATE INDEX ix_profiles_type ON profiles (type);

CREATE TABLE deals (
    id SERIAL NOT NULL, 
    profile_id INTEGER NOT NULL, 
    buyer_id INTEGER, 
    buyer_name VARCHAR(160) NOT NULL, 
    buyer_type VARCHAR(20) NOT NULL, 
    buyer_phone VARCHAR(20), 
    buyer_email VARCHAR(190), 
    product VARCHAR(100) NOT NULL, 
    quantity FLOAT NOT NULL, 
    unit VARCHAR(10) NOT NULL, 
    offer_price FLOAT, 
    delivery_place VARCHAR(200), 
    message TEXT, 
    status VARCHAR(20) NOT NULL, 
    final_quantity FLOAT, 
    final_price FLOAT, 
    admin_notes TEXT, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    agreed_at TIMESTAMP WITHOUT TIME ZONE, 
    delivered_at TIMESTAMP WITHOUT TIME ZONE, 
    PRIMARY KEY (id), 
    FOREIGN KEY(buyer_id) REFERENCES users (id) ON DELETE SET NULL, 
    FOREIGN KEY(profile_id) REFERENCES profiles (id)
);

CREATE INDEX ix_deals_product ON deals (product);

CREATE INDEX ix_deals_status ON deals (status);

CREATE TABLE events (
    id SERIAL NOT NULL, 
    kind VARCHAR(10) NOT NULL, 
    term VARCHAR(100), 
    results INTEGER, 
    profile_id INTEGER, 
    visitor VARCHAR(20) NOT NULL, 
    on_date DATE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE INDEX ix_events_kind ON events (kind);

CREATE TABLE photos (
    id SERIAL NOT NULL, 
    profile_id INTEGER NOT NULL, 
    filename VARCHAR(60) NOT NULL, 
    caption VARCHAR(160), 
    approved BOOLEAN NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE products (
    id SERIAL NOT NULL, 
    profile_id INTEGER NOT NULL, 
    name VARCHAR(100) NOT NULL, 
    variety VARCHAR(100), 
    unit VARCHAR(10) NOT NULL, 
    annual_quantity FLOAT, 
    productivity VARCHAR(160), 
    sowing_months JSON NOT NULL, 
    harvest_months JSON NOT NULL, 
    cost_price FLOAT, 
    farm_gate_price FLOAT, 
    PRIMARY KEY (id), 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE INDEX ix_products_name ON products (name);

CREATE TABLE routes (
    id SERIAL NOT NULL, 
    profile_id INTEGER NOT NULL, 
    name VARCHAR(160) NOT NULL, 
    product VARCHAR(100), 
    notes TEXT, 
    PRIMARY KEY (id), 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE soil_tests (
    id SERIAL NOT NULL, 
    profile_id INTEGER, 
    district_id INTEGER NOT NULL, 
    village VARCHAR(100), 
    tested_on DATE NOT NULL, 
    ph FLOAT, 
    organic_carbon FLOAT, 
    nitrogen FLOAT, 
    phosphorus FLOAT, 
    potassium FLOAT, 
    source VARCHAR(200), 
    PRIMARY KEY (id), 
    FOREIGN KEY(district_id) REFERENCES districts (id), 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE route_stops (
    id SERIAL NOT NULL, 
    route_id INTEGER NOT NULL, 
    seq INTEGER NOT NULL, 
    kind VARCHAR(20) NOT NULL, 
    name VARCHAR(160) NOT NULL, 
    profile_id INTEGER, 
    lat FLOAT NOT NULL, 
    lng FLOAT NOT NULL, 
    mode VARCHAR(20), 
    distance_km FLOAT, 
    duration_min FLOAT, 
    cost FLOAT, 
    driver_id INTEGER, 
    road_km FLOAT, 
    road_min FLOAT, 
    path JSON, 
    PRIMARY KEY (id), 
    FOREIGN KEY(driver_id) REFERENCES drivers (id) ON DELETE SET NULL, 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE SET NULL, 
    FOREIGN KEY(route_id) REFERENCES routes (id) ON DELETE CASCADE
);

CREATE TABLE trips (
    id SERIAL NOT NULL, 
    deal_id INTEGER NOT NULL, 
    driver_id INTEGER, 
    token_hash VARCHAR(64) NOT NULL, 
    expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    started_at TIMESTAMP WITHOUT TIME ZONE, 
    ended_at TIMESTAMP WITHOUT TIME ZONE, 
    PRIMARY KEY (id), 
    FOREIGN KEY(deal_id) REFERENCES deals (id) ON DELETE CASCADE, 
    FOREIGN KEY(driver_id) REFERENCES drivers (id) ON DELETE SET NULL, 
    UNIQUE (token_hash)
);

CREATE TABLE trip_positions (
    id SERIAL NOT NULL, 
    trip_id INTEGER NOT NULL, 
    lat FLOAT NOT NULL, 
    lng FLOAT NOT NULL, 
    at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(trip_id) REFERENCES trips (id) ON DELETE CASCADE
);

CREATE INDEX ix_trip_positions_at ON trip_positions (at);

CREATE INDEX ix_trip_positions_trip_id ON trip_positions (trip_id);

INSERT INTO alembic_version (version_num) VALUES ('0001') RETURNING alembic_version.version_num;

-- Running upgrade 0001 -> 0002

CREATE TABLE commodities (
    id SERIAL NOT NULL, 
    name VARCHAR(100) NOT NULL, 
    category VARCHAR(20) NOT NULL, 
    names JSON NOT NULL, 
    aliases JSON NOT NULL, 
    featured BOOLEAN NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (name)
);

CREATE INDEX ix_commodities_category ON commodities (category);

CREATE TABLE audit_log (
    id SERIAL NOT NULL, 
    user_id INTEGER, 
    action VARCHAR(160) NOT NULL, 
    at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE requirements (
    id SERIAL NOT NULL, 
    buyer_id INTEGER NOT NULL, 
    commodity_id INTEGER, 
    status VARCHAR(20) NOT NULL, 
    product VARCHAR(100) NOT NULL, 
    quantity FLOAT NOT NULL, 
    unit VARCHAR(10) NOT NULL, 
    quality TEXT, 
    district_id INTEGER, 
    target_price FLOAT, 
    delivery_place VARCHAR(200), 
    frequency VARCHAR(10) NOT NULL, 
    needed_by DATE, 
    details TEXT, 
    invited_only BOOLEAN NOT NULL, 
    review_note TEXT, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(buyer_id) REFERENCES users (id) ON DELETE CASCADE, 
    FOREIGN KEY(commodity_id) REFERENCES commodities (id) ON DELETE SET NULL, 
    FOREIGN KEY(district_id) REFERENCES districts (id)
);

CREATE INDEX ix_requirements_buyer_id ON requirements (buyer_id);

CREATE INDEX ix_requirements_commodity_id ON requirements (commodity_id);

CREATE INDEX ix_requirements_status ON requirements (status);

CREATE TABLE invites (
    requirement_id INTEGER NOT NULL, 
    profile_id INTEGER NOT NULL, 
    PRIMARY KEY (requirement_id, profile_id), 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(requirement_id) REFERENCES requirements (id) ON DELETE CASCADE
);

CREATE TABLE listings (
    id SERIAL NOT NULL, 
    profile_id INTEGER NOT NULL, 
    commodity_id INTEGER, 
    status VARCHAR(20) NOT NULL, 
    name VARCHAR(100) NOT NULL, 
    variety VARCHAR(100), 
    sale VARCHAR(10) NOT NULL, 
    quantity FLOAT NOT NULL, 
    unit VARCHAR(10) NOT NULL, 
    price FLOAT, 
    min_order FLOAT, 
    grade VARCHAR(60), 
    quality TEXT, 
    packaging VARCHAR(200), 
    harvest_date DATE, 
    availability VARCHAR(20) NOT NULL, 
    certification VARCHAR(200), 
    certification_verified BOOLEAN NOT NULL, 
    pickup BOOLEAN NOT NULL, 
    delivery BOOLEAN NOT NULL, 
    description TEXT, 
    submission JSON, 
    review_token VARCHAR(32), 
    review_note TEXT, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(commodity_id) REFERENCES commodities (id) ON DELETE SET NULL, 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE INDEX ix_listings_commodity_id ON listings (commodity_id);

CREATE INDEX ix_listings_profile_id ON listings (profile_id);

CREATE INDEX ix_listings_review_token ON listings (review_token);

CREATE INDEX ix_listings_status ON listings (status);

CREATE TABLE offers (
    id SERIAL NOT NULL, 
    requirement_id INTEGER NOT NULL, 
    profile_id INTEGER NOT NULL, 
    status VARCHAR(20) NOT NULL, 
    price FLOAT NOT NULL, 
    quantity FLOAT NOT NULL, 
    grade VARCHAR(60), 
    available_from DATE, 
    delivery BOOLEAN NOT NULL, 
    note TEXT, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(requirement_id) REFERENCES requirements (id) ON DELETE CASCADE, 
    CONSTRAINT one_offer_each UNIQUE (requirement_id, profile_id)
);

CREATE INDEX ix_offers_profile_id ON offers (profile_id);

CREATE INDEX ix_offers_status ON offers (status);

CREATE TABLE favourites (
    id SERIAL NOT NULL, 
    user_id INTEGER NOT NULL, 
    profile_id INTEGER, 
    listing_id INTEGER, 
    PRIMARY KEY (id), 
    FOREIGN KEY(listing_id) REFERENCES listings (id) ON DELETE CASCADE, 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
    CONSTRAINT saved_once UNIQUE (user_id, profile_id, listing_id)
);

CREATE TABLE reports (
    id SERIAL NOT NULL, 
    profile_id INTEGER, 
    listing_id INTEGER, 
    reason VARCHAR(20) NOT NULL, 
    details TEXT, 
    closed BOOLEAN NOT NULL, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(listing_id) REFERENCES listings (id) ON DELETE CASCADE, 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE INDEX ix_reports_closed ON reports (closed);

CREATE TABLE customer_reviews (
    id SERIAL NOT NULL, 
    deal_id INTEGER NOT NULL, 
    profile_id INTEGER NOT NULL, 
    rating INTEGER NOT NULL, 
    comment TEXT, 
    status VARCHAR(20) NOT NULL, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(deal_id) REFERENCES deals (id) ON DELETE CASCADE, 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    UNIQUE (deal_id)
);

CREATE INDEX ix_customer_reviews_profile_id ON customer_reviews (profile_id);

CREATE INDEX ix_customer_reviews_status ON customer_reviews (status);

CREATE TABLE messages (
    id SERIAL NOT NULL, 
    deal_id INTEGER NOT NULL, 
    sender VARCHAR(10) NOT NULL, 
    body TEXT NOT NULL, 
    shared_body TEXT, 
    price FLOAT, 
    quantity FLOAT, 
    to_buyer BOOLEAN NOT NULL, 
    to_producer BOOLEAN NOT NULL, 
    handled BOOLEAN NOT NULL, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(deal_id) REFERENCES deals (id) ON DELETE CASCADE
);

CREATE INDEX ix_messages_deal_id ON messages (deal_id);

CREATE INDEX ix_messages_handled ON messages (handled);

ALTER TABLE deals ADD COLUMN commodity_id INTEGER;

ALTER TABLE deals ADD COLUMN listing_id INTEGER;

ALTER TABLE deals ADD COLUMN requirement_id INTEGER;

ALTER TABLE deals ADD COLUMN fulfilment VARCHAR(10);

ALTER TABLE deals ADD CONSTRAINT fk_deals_listing_id FOREIGN KEY(listing_id) REFERENCES listings (id) ON DELETE SET NULL;

ALTER TABLE deals ADD CONSTRAINT fk_deals_requirement_id FOREIGN KEY(requirement_id) REFERENCES requirements (id) ON DELETE SET NULL;

ALTER TABLE deals ADD CONSTRAINT fk_deals_commodity_id FOREIGN KEY(commodity_id) REFERENCES commodities (id) ON DELETE SET NULL;

ALTER TABLE photos ADD COLUMN listing_id INTEGER;

ALTER TABLE photos ADD CONSTRAINT fk_photos_listing_id FOREIGN KEY(listing_id) REFERENCES listings (id) ON DELETE CASCADE;

ALTER TABLE prices ADD COLUMN commodity_id INTEGER;

ALTER TABLE prices ADD CONSTRAINT fk_prices_commodity_id FOREIGN KEY(commodity_id) REFERENCES commodities (id) ON DELETE SET NULL;

ALTER TABLE products ADD COLUMN commodity_id INTEGER;

ALTER TABLE products ADD CONSTRAINT fk_products_commodity_id FOREIGN KEY(commodity_id) REFERENCES commodities (id) ON DELETE SET NULL;

ALTER TABLE profiles ADD COLUMN verified_on DATE;

UPDATE alembic_version SET version_num='0002' WHERE alembic_version.version_num = '0001';

-- Running upgrade 0002 -> 0003

CREATE TABLE estimates (
    id SERIAL NOT NULL, 
    commodity_id INTEGER NOT NULL, 
    district_id INTEGER NOT NULL, 
    year VARCHAR(9) NOT NULL, 
    quantity FLOAT NOT NULL, 
    unit VARCHAR(10) NOT NULL, 
    verified BOOLEAN NOT NULL, 
    source VARCHAR(200) NOT NULL, 
    source_url VARCHAR(500), 
    PRIMARY KEY (id), 
    FOREIGN KEY(commodity_id) REFERENCES commodities (id) ON DELETE CASCADE, 
    FOREIGN KEY(district_id) REFERENCES districts (id)
);

CREATE INDEX ix_estimates_commodity_id ON estimates (commodity_id);

CREATE TABLE opportunities (
    id SERIAL NOT NULL, 
    published BOOLEAN NOT NULL, 
    commodity_id INTEGER, 
    district_id INTEGER, 
    gap VARCHAR(300) NOT NULL, 
    evidence TEXT NOT NULL, 
    stakeholders TEXT, 
    intervention TEXT, 
    potential TEXT, 
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(commodity_id) REFERENCES commodities (id) ON DELETE SET NULL, 
    FOREIGN KEY(district_id) REFERENCES districts (id)
);

CREATE INDEX ix_opportunities_published ON opportunities (published);

CREATE TABLE members (
    id SERIAL NOT NULL, 
    profile_id INTEGER NOT NULL, 
    name VARCHAR(120) NOT NULL, 
    village VARCHAR(100), 
    phone VARCHAR(20), 
    PRIMARY KEY (id), 
    FOREIGN KEY(profile_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE INDEX ix_members_profile_id ON members (profile_id);

CREATE TABLE member_produce (
    id SERIAL NOT NULL, 
    member_id INTEGER NOT NULL, 
    name VARCHAR(100) NOT NULL, 
    commodity_id INTEGER, 
    quantity FLOAT NOT NULL, 
    unit VARCHAR(10) NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(commodity_id) REFERENCES commodities (id) ON DELETE SET NULL, 
    FOREIGN KEY(member_id) REFERENCES members (id) ON DELETE CASCADE
);

CREATE INDEX ix_member_produce_member_id ON member_produce (member_id);

UPDATE alembic_version SET version_num='0003' WHERE alembic_version.version_num = '0002';

-- Running upgrade 0003 -> 0004

CREATE TABLE vector_embeddings (
    id SERIAL NOT NULL, 
    source_table VARCHAR(100) NOT NULL, 
    source_id INTEGER, 
    title VARCHAR(255) NOT NULL, 
    content TEXT NOT NULL, 
    source VARCHAR(255), 
    status VARCHAR(10) NOT NULL, 
    vector JSON, 
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (source_table, source_id)
);

CREATE INDEX ix_vector_embeddings_status ON vector_embeddings (status);

UPDATE alembic_version SET version_num='0004' WHERE alembic_version.version_num = '0003';

-- Running upgrade 0004 -> 0005

ALTER TABLE opportunities ADD COLUMN origin VARCHAR(60);

UPDATE alembic_version SET version_num='0005' WHERE alembic_version.version_num = '0004';

-- Running upgrade 0005 -> 0006

ALTER TABLE alembic_version ENABLE ROW LEVEL SECURITY;

ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE commodities ENABLE ROW LEVEL SECURITY;

ALTER TABLE customer_reviews ENABLE ROW LEVEL SECURITY;

ALTER TABLE deals ENABLE ROW LEVEL SECURITY;

ALTER TABLE districts ENABLE ROW LEVEL SECURITY;

ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;

ALTER TABLE estimates ENABLE ROW LEVEL SECURITY;

ALTER TABLE events ENABLE ROW LEVEL SECURITY;

ALTER TABLE favourites ENABLE ROW LEVEL SECURITY;

ALTER TABLE invites ENABLE ROW LEVEL SECURITY;

ALTER TABLE listings ENABLE ROW LEVEL SECURITY;

ALTER TABLE login_sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE member_produce ENABLE ROW LEVEL SECURITY;

ALTER TABLE members ENABLE ROW LEVEL SECURITY;

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE offers ENABLE ROW LEVEL SECURITY;

ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;

ALTER TABLE photos ENABLE ROW LEVEL SECURITY;

ALTER TABLE prices ENABLE ROW LEVEL SECURITY;

ALTER TABLE products ENABLE ROW LEVEL SECURITY;

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE requirements ENABLE ROW LEVEL SECURITY;

ALTER TABLE route_stops ENABLE ROW LEVEL SECURITY;

ALTER TABLE routes ENABLE ROW LEVEL SECURITY;

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE soil_tests ENABLE ROW LEVEL SECURITY;

ALTER TABLE trip_positions ENABLE ROW LEVEL SECURITY;

ALTER TABLE trips ENABLE ROW LEVEL SECURITY;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

ALTER TABLE vector_embeddings ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE alembic_version, alerts, audit_log, commodities, customer_reviews, deals, districts, drivers, estimates, events, favourites, invites, listings, login_sessions, member_produce, members, messages, offers, opportunities, photos, prices, products, profiles, reports, requirements, route_stops, routes, settings, soil_tests, trip_positions, trips, users, vector_embeddings FROM anon, authenticated;
    END IF;
END $$;

UPDATE alembic_version SET version_num='0006' WHERE alembic_version.version_num = '0005';

INSERT INTO commodities (id, name, category, names, aliases, featured) VALUES
(1, 'Large cardamom', 'spice', '{"hi": "बड़ी इलायची", "ne": "अलैंची", "bn": "বড় এলাচ"}', '["cardamom", "alaichi", "elaichi", "इलायची", "এলাচ"]', TRUE),
(2, 'Ginger', 'spice', '{"hi": "अदरक", "ne": "अदुवा", "bn": "আদা"}', '["adrak", "aduwa", "ada"]', TRUE),
(3, 'Tea', 'tea', '{"hi": "चाय", "ne": "चिया", "bn": "চা"}', '["darjeeling tea", "chai", "chiya", "cha"]', TRUE),
(4, 'Orange', 'fruit', '{"hi": "संतरा", "ne": "सुन्तला", "bn": "কমলা"}', '["mandarin", "santra", "suntala", "komola", "सुन्तोला", "কমলালেবু"]', TRUE),
(5, 'Turmeric', 'spice', '{"hi": "हल्दी", "ne": "बेसार", "bn": "হলুদ"}', '["haldi", "besar", "holud"]', TRUE),
(6, 'French bean', 'vegetable', '{"hi": "फ्रेंच बीन", "ne": "सिमी", "bn": "ফ্রেঞ্চ বিন"}', '["bean", "simi"]', FALSE),
(7, 'Potato', 'vegetable', '{"hi": "आलू", "ne": "आलु", "bn": "আলু"}', '["aloo", "alu"]', FALSE),
(8, 'Maize', 'grain', '{"hi": "मक्का", "ne": "मकै", "bn": "ভুট্টা"}', '["corn", "makai", "makka", "bhutta"]', FALSE),
(9, 'Rice', 'grain', '{"hi": "चावल", "ne": "चामल", "bn": "চাল"}', '["paddy", "dhan", "धान", "ধান"]', FALSE),
(10, 'Cabbage', 'vegetable', '{"hi": "पत्ता गोभी", "ne": "बन्दा", "bn": "বাঁধাকপি"}', '["bandhakopi"]', FALSE),
(11, 'Cauliflower', 'vegetable', '{"hi": "फूल गोभी", "ne": "काउली", "bn": "ফুলকপি"}', '["gobi", "gobhi"]', FALSE),
(12, 'Tomato', 'vegetable', '{"hi": "टमाटर", "ne": "गोलभेंडा", "bn": "টমেটো"}', '["tamatar", "golbheda"]', FALSE);

SELECT setval(pg_get_serial_sequence('commodities', 'id'), (SELECT max(id) FROM commodities));

INSERT INTO districts (id, name, state, lat, lng, mapping) VALUES
(1, 'Anantnag', 'Jammu & Kashmir', 33.7827, 75.2861, FALSE),
(2, 'Budgam', 'Jammu & Kashmir', 33.9244, 74.6298, FALSE),
(3, 'Baramulla', 'Jammu & Kashmir', 34.1595, 74.303, FALSE),
(4, 'Doda', 'Jammu & Kashmir', 33.0737, 75.6799, FALSE),
(5, 'Jammu', 'Jammu & Kashmir', 32.778, 74.8245, FALSE),
(6, 'Kargil', 'Ladakh', 34.2164, 76.2756, FALSE),
(7, 'Kathua', 'Jammu & Kashmir', 32.5737, 75.587, FALSE),
(8, 'Kupwara', 'Jammu & Kashmir', 34.4967, 74.1955, FALSE),
(9, 'Leh Ladakh', 'Ladakh', 34.5208, 77.6451, FALSE),
(10, 'Poonch', 'Jammu & Kashmir', 33.7835, 74.1245, FALSE),
(11, 'Pulwama', 'Jammu & Kashmir', 33.9497, 75.0135, FALSE),
(12, 'Rajouri', 'Jammu & Kashmir', 33.2866, 74.3657, FALSE),
(13, 'Srinagar', 'Jammu & Kashmir', 34.1124, 74.8216, FALSE),
(14, 'Udhampur', 'Jammu & Kashmir', 32.8982, 75.2961, FALSE),
(15, 'Bilaspur', 'Himachal Pradesh', 31.3488, 76.6924, FALSE),
(16, 'Chamba', 'Himachal Pradesh', 32.6176, 76.2112, FALSE),
(17, 'Hamirpur', 'Himachal Pradesh', 31.6671, 76.5255, FALSE),
(18, 'Kangra', 'Himachal Pradesh', 32.0637, 76.3314, FALSE),
(19, 'Kinnaur', 'Himachal Pradesh', 31.5953, 78.414, FALSE),
(20, 'Kullu', 'Himachal Pradesh', 31.9121, 77.428, FALSE),
(21, 'Lahaul And Spiti', 'Himachal Pradesh', 32.5121, 77.6269, FALSE),
(22, 'Mandi', 'Himachal Pradesh', 31.6368, 76.9916, FALSE),
(23, 'Shimla', 'Himachal Pradesh', 31.184, 77.6385, FALSE),
(24, 'Sirmaur', 'Himachal Pradesh', 30.6396, 77.4204, FALSE),
(25, 'Solan', 'Himachal Pradesh', 31.0513, 76.8713, FALSE),
(26, 'Una', 'Himachal Pradesh', 31.5603, 76.2374, FALSE),
(27, 'Amritsar', 'Punjab', 31.7277, 74.8419, FALSE),
(28, 'Bathinda', 'Punjab', 30.1723, 75.04, FALSE),
(29, 'Faridkot', 'Punjab', 30.6282, 74.7929, FALSE),
(30, 'Fatehgarh Sahib', 'Punjab', 30.6256, 76.3993, FALSE),
(31, 'Ferozepur', 'Punjab', 30.957, 74.7846, FALSE),
(32, 'Gurdaspur', 'Punjab', 31.9114, 75.2927, FALSE),
(33, 'Hoshiarpur', 'Punjab', 31.7167, 75.7982, FALSE),
(34, 'Jalandhar', 'Punjab', 31.1496, 75.5623, FALSE),
(35, 'Kapurthala', 'Punjab', 31.3715, 75.3195, FALSE),
(36, 'Ludhiana', 'Punjab', 30.8342, 75.9462, FALSE),
(37, 'Mansa', 'Punjab', 29.9597, 75.4413, FALSE),
(38, 'Moga', 'Punjab', 30.7618, 75.1703, FALSE),
(39, 'Sri Muktsar Sahib', 'Punjab', 30.2998, 74.5384, FALSE),
(40, 'Shahid Bhagat Singh Nagar', 'Punjab', 31.0915, 76.0659, FALSE),
(41, 'Patiala', 'Punjab', 30.3017, 76.3422, FALSE),
(42, 'Rupnagar', 'Punjab', 31.1078, 76.5206, FALSE),
(43, 'Sangrur', 'Punjab', 30.1342, 75.8647, FALSE),
(44, 'Chandigarh', 'Chandigarh', 30.7293, 76.7806, FALSE),
(45, 'Almora', 'Uttarakhand', 29.694, 79.5021, FALSE),
(46, 'Bageshwar', 'Uttarakhand', 29.9903, 79.9372, FALSE),
(47, 'Chamoli', 'Uttarakhand', 30.5173, 79.6238, FALSE),
(48, 'Champawat', 'Uttarakhand', 29.2828, 80.0752, FALSE),
(49, 'Dehradun', 'Uttarakhand', 30.3873, 77.8959, FALSE),
(50, 'Haridwar', 'Uttarakhand', 29.8789, 77.9874, FALSE),
(51, 'Nainital', 'Uttarakhand', 29.2963, 79.5161, FALSE),
(52, 'Pauri Garhwal', 'Uttarakhand', 29.8704, 78.7743, FALSE),
(53, 'Pithoragarh', 'Uttarakhand', 30.1135, 80.3666, FALSE),
(54, 'Rudraprayag', 'Uttarakhand', 30.5164, 79.0364, FALSE),
(55, 'Tehri Garhwal', 'Uttarakhand', 30.363, 78.5389, FALSE),
(56, 'Udham Singh Nagar', 'Uttarakhand', 29.0685, 79.3218, FALSE),
(57, 'Uttarkashi', 'Uttarakhand', 30.9214, 78.4298, FALSE),
(58, 'Ambala', 'Haryana', 30.2926, 76.9899, FALSE),
(59, 'Bhiwani', 'Haryana', 28.7675, 75.8954, FALSE),
(60, 'Faridabad', 'Haryana', 28.3547, 77.3428, FALSE),
(61, 'Fatehabad', 'Haryana', 29.5689, 75.577, FALSE),
(62, 'Gurugram', 'Haryana', 28.415, 76.9279, FALSE),
(63, 'Hisar', 'Haryana', 29.1913, 75.6856, FALSE),
(64, 'Jhajjar', 'Haryana', 28.607, 76.6477, FALSE),
(65, 'Jind', 'Haryana', 29.4043, 76.3336, FALSE),
(66, 'Kaithal', 'Haryana', 29.772, 76.393, FALSE),
(67, 'Karnal', 'Haryana', 29.6982, 76.8873, FALSE),
(68, 'Kurukshetra', 'Haryana', 30.0387, 76.7849, FALSE),
(69, 'Mahendragarh', 'Haryana', 28.2585, 76.1857, FALSE),
(70, 'Panchkula', 'Haryana', 30.6568, 76.9973, FALSE),
(71, 'Panipat', 'Haryana', 29.338, 76.9281, FALSE),
(72, 'Rewari', 'Haryana', 28.2486, 76.5416, FALSE),
(73, 'Rohtak', 'Haryana', 28.9145, 76.5255, FALSE),
(74, 'Sirsa', 'Haryana', 29.6247, 74.9007, FALSE),
(75, 'Sonipat', 'Haryana', 29.0432, 76.9263, FALSE),
(76, 'Yamunanagar', 'Haryana', 30.2343, 77.3023, FALSE),
(77, 'Central', 'Delhi', 28.6538, 77.146, FALSE),
(78, 'East', 'Delhi', 28.626, 77.2914, FALSE),
(79, 'New Delhi', 'Delhi', 28.5915, 77.142, FALSE),
(80, 'North', 'Delhi', 28.7436, 77.1879, FALSE),
(81, 'North East', 'Delhi', 28.7037, 77.2629, FALSE),
(82, 'North West', 'Delhi', 28.7207, 77.1009, FALSE),
(83, 'South', 'Delhi', 28.4899, 77.1842, FALSE),
(84, 'South West', 'Delhi', 28.5802, 76.9756, FALSE),
(85, 'West', 'Delhi', 28.6294, 77.0824, FALSE),
(86, 'Ajmer', 'Rajasthan', 26.312, 74.8662, FALSE),
(87, 'Alwar', 'Rajasthan', 27.3862, 76.6458, FALSE),
(88, 'Banswara', 'Rajasthan', 23.4792, 74.3533, FALSE),
(89, 'Baran', 'Rajasthan', 25.0618, 76.6482, FALSE),
(90, 'Barmer', 'Rajasthan', 25.6162, 71.1227, FALSE),
(91, 'Bharatpur', 'Rajasthan', 27.0232, 77.3193, FALSE),
(92, 'Bhilwara', 'Rajasthan', 25.5241, 74.7417, FALSE),
(93, 'Bikaner', 'Rajasthan', 28.149, 73.1849, FALSE),
(94, 'Bundi', 'Rajasthan', 25.4988, 75.792, FALSE),
(95, 'Chittorgarh', 'Rajasthan', 24.8365, 74.5446, FALSE),
(96, 'Churu', 'Rajasthan', 28.4029, 74.6414, FALSE),
(97, 'Dausa', 'Rajasthan', 26.9223, 76.4878, FALSE),
(98, 'Dholpur', 'Rajasthan', 26.6813, 77.7013, FALSE),
(99, 'Dungarpur', 'Rajasthan', 23.7293, 73.8538, FALSE),
(100, 'Ganganagar', 'Rajasthan', 29.3959, 73.5705, FALSE),
(101, 'Hanumangarh', 'Rajasthan', 29.1364, 74.4816, FALSE),
(102, 'Jaipur', 'Rajasthan', 26.8945, 75.6716, FALSE),
(103, 'Jaisalmer', 'Rajasthan', 27.0552, 70.9056, FALSE),
(104, 'Jalore', 'Rajasthan', 25.0934, 72.2074, FALSE),
(105, 'Jhalawar', 'Rajasthan', 24.4608, 76.3392, FALSE),
(106, 'Jhunjhunu', 'Rajasthan', 28.0618, 75.5507, FALSE),
(107, 'Jodhpur', 'Rajasthan', 26.4497, 73.0071, FALSE),
(108, 'Karauli', 'Rajasthan', 26.3831, 77.0057, FALSE),
(109, 'Kota', 'Rajasthan', 25.0236, 76.017, FALSE),
(110, 'Nagaur', 'Rajasthan', 27.0263, 73.9224, FALSE),
(111, 'Pali', 'Rajasthan', 25.5938, 73.412, FALSE),
(112, 'Rajsamand', 'Rajasthan', 25.1895, 73.8334, FALSE),
(113, 'Sawai Madhopur', 'Rajasthan', 26.179, 76.3842, FALSE),
(114, 'Sikar', 'Rajasthan', 27.6197, 75.0734, FALSE),
(115, 'Sirohi', 'Rajasthan', 24.7618, 72.7768, FALSE),
(116, 'Tonk', 'Rajasthan', 26.1483, 75.666, FALSE),
(117, 'Udaipur', 'Rajasthan', 24.5343, 73.451, FALSE),
(118, 'Agra', 'Uttar Pradesh', 27.0859, 78.0473, FALSE),
(119, 'Aligarh', 'Uttar Pradesh', 27.9236, 77.9726, FALSE),
(120, 'Prayagraj', 'Uttar Pradesh', 25.304, 81.9602, FALSE),
(121, 'Ambedkar Nagar', 'Uttar Pradesh', 26.4186, 82.6661, FALSE),
(122, 'Auraiya', 'Uttar Pradesh', 26.6582, 79.4791, FALSE),
(123, 'Azamgarh', 'Uttar Pradesh', 26.0434, 83.0689, FALSE),
(124, 'Baghpat', 'Uttar Pradesh', 29.0573, 77.3073, FALSE),
(125, 'Bahraich', 'Uttar Pradesh', 27.6982, 81.4928, FALSE),
(126, 'Ballia', 'Uttar Pradesh', 25.8718, 84.0664, FALSE),
(127, 'Balrampur', 'Uttar Pradesh', 27.5029, 82.3564, FALSE),
(128, 'Banda', 'Uttar Pradesh', 25.4709, 80.5574, FALSE),
(129, 'Bara Banki', 'Uttar Pradesh', 26.939, 81.3324, FALSE),
(130, 'Bareilly', 'Uttar Pradesh', 28.458, 79.4314, FALSE),
(131, 'Basti', 'Uttar Pradesh', 26.8105, 82.6335, FALSE),
(132, 'Bijnor', 'Uttar Pradesh', 29.3862, 78.3889, FALSE),
(133, 'Budaun', 'Uttar Pradesh', 28.1305, 78.915, FALSE),
(134, 'Bulandshahr', 'Uttar Pradesh', 28.3625, 78.0145, FALSE),
(135, 'Chandauli', 'Uttar Pradesh', 25.2862, 83.2725, FALSE),
(136, 'Chitrakoot', 'Uttar Pradesh', 25.2062, 81.0775, FALSE),
(137, 'Deoria', 'Uttar Pradesh', 26.415, 83.768, FALSE),
(138, 'Etah', 'Uttar Pradesh', 27.5202, 78.756, FALSE),
(139, 'Etawah', 'Uttar Pradesh', 26.7912, 79.1221, FALSE),
(140, 'Ayodhya', 'Uttar Pradesh', 26.6446, 82.0653, FALSE),
(141, 'Farrukhabad', 'Uttar Pradesh', 27.4243, 79.4573, FALSE),
(142, 'Fatehpur', 'Uttar Pradesh', 25.8711, 80.7658, FALSE),
(143, 'Firozabad', 'Uttar Pradesh', 27.1872, 78.5264, FALSE),
(144, 'Gautam Buddha Nagar', 'Uttar Pradesh', 28.5029, 77.5278, FALSE),
(145, 'Ghaziabad', 'Uttar Pradesh', 28.7645, 77.4974, FALSE),
(146, 'Ghazipur', 'Uttar Pradesh', 25.6387, 83.5694, FALSE),
(147, 'Gonda', 'Uttar Pradesh', 27.0776, 82.0156, FALSE),
(148, 'Gorakhpur', 'Uttar Pradesh', 26.6583, 83.362, FALSE),
(149, 'Hamirpur', 'Uttar Pradesh', 25.7997, 80.0183, FALSE),
(150, 'Hardoi', 'Uttar Pradesh', 27.3176, 80.1446, FALSE),
(151, 'Jalaun', 'Uttar Pradesh', 26.093, 79.368, FALSE),
(152, 'Jaunpur', 'Uttar Pradesh', 25.7407, 82.5662, FALSE),
(153, 'Jhansi', 'Uttar Pradesh', 25.5141, 79.1407, FALSE),
(154, 'Amroha', 'Uttar Pradesh', 28.8361, 78.2844, FALSE),
(155, 'Kannauj', 'Uttar Pradesh', 27.026, 79.7196, FALSE),
(156, 'Kanpur Dehat', 'Uttar Pradesh', 26.4396, 79.8529, FALSE),
(157, 'Kanpur Nagar', 'Uttar Pradesh', 26.3248, 80.3252, FALSE),
(158, 'Kaushambi', 'Uttar Pradesh', 25.4963, 81.4151, FALSE),
(159, 'Kheri', 'Uttar Pradesh', 28.1506, 80.6722, FALSE),
(160, 'Kushinagar', 'Uttar Pradesh', 26.8813, 83.9082, FALSE),
(161, 'Lalitpur', 'Uttar Pradesh', 24.6537, 78.526, FALSE),
(162, 'Lucknow', 'Uttar Pradesh', 26.842, 80.9055, FALSE),
(163, 'Hathras', 'Uttar Pradesh', 27.6047, 78.1396, FALSE),
(164, 'Mahrajganj', 'Uttar Pradesh', 27.2255, 83.5557, FALSE),
(165, 'Mahoba', 'Uttar Pradesh', 25.3591, 79.7403, FALSE),
(166, 'Mainpuri', 'Uttar Pradesh', 27.1855, 79.0506, FALSE),
(167, 'Mathura', 'Uttar Pradesh', 27.5882, 77.6154, FALSE),
(168, 'Mau', 'Uttar Pradesh', 26.049, 83.5463, FALSE),
(169, 'Meerut', 'Uttar Pradesh', 29.0296, 77.7835, FALSE),
(170, 'Mirzapur', 'Uttar Pradesh', 25.0119, 82.6088, FALSE),
(171, 'Moradabad', 'Uttar Pradesh', 28.9559, 78.7725, FALSE),
(172, 'Muzaffarnagar', 'Uttar Pradesh', 29.4138, 77.7545, FALSE),
(173, 'Pilibhit', 'Uttar Pradesh', 28.5611, 80.0507, FALSE),
(174, 'Pratapgarh', 'Uttar Pradesh', 25.8868, 81.8325, FALSE),
(175, 'Rae Bareli', 'Uttar Pradesh', 26.1999, 81.1797, FALSE),
(176, 'Rampur', 'Uttar Pradesh', 28.8066, 79.1506, FALSE),
(177, 'Saharanpur', 'Uttar Pradesh', 29.9279, 77.5226, FALSE),
(178, 'Sant Kabir Nagar', 'Uttar Pradesh', 26.8464, 83.0101, FALSE),
(179, 'Bhadohi', 'Uttar Pradesh', 25.3479, 82.4641, FALSE),
(180, 'Shahjahanpur', 'Uttar Pradesh', 27.9429, 79.815, FALSE),
(181, 'Shrawasti', 'Uttar Pradesh', 27.7109, 81.903, FALSE),
(182, 'Siddharthnagar', 'Uttar Pradesh', 27.2621, 82.8815, FALSE),
(183, 'Sitapur', 'Uttar Pradesh', 27.5171, 80.8522, FALSE),
(184, 'Sonbhadra', 'Uttar Pradesh', 24.408, 83.0519, FALSE),
(185, 'Sultanpur', 'Uttar Pradesh', 26.2485, 82.1877, FALSE),
(186, 'Unnao', 'Uttar Pradesh', 26.6411, 80.5106, FALSE),
(187, 'Varanasi', 'Uttar Pradesh', 25.3924, 82.9073, FALSE),
(188, 'Araria', 'Bihar', 26.1684, 87.3696, FALSE),
(189, 'Aurangabad', 'Bihar', 24.7909, 84.4087, FALSE),
(190, 'Banka', 'Bihar', 24.8541, 86.8371, FALSE),
(191, 'Begusarai', 'Bihar', 25.4981, 86.1309, FALSE),
(192, 'Bhagalpur', 'Bihar', 25.2696, 87.0828, FALSE),
(193, 'Bhojpur', 'Bihar', 25.4708, 84.5425, FALSE),
(194, 'Buxar', 'Bihar', 25.5048, 84.1111, FALSE),
(195, 'Darbhanga', 'Bihar', 26.053, 86.1284, FALSE),
(196, 'Gaya', 'Bihar', 24.7168, 84.9693, FALSE),
(197, 'Gopalganj', 'Bihar', 26.4853, 84.3454, FALSE),
(198, 'Jamui', 'Bihar', 24.7836, 86.2938, FALSE),
(199, 'Jehanabad', 'Bihar', 25.1551, 85.0168, FALSE),
(200, 'Kaimur (Bhabua)', 'Bihar', 25.0017, 83.5793, FALSE),
(201, 'Katihar', 'Bihar', 25.5351, 87.65, FALSE),
(202, 'Khagaria', 'Bihar', 25.5136, 86.6789, FALSE),
(203, 'Kishanganj', 'Bihar', 26.264, 87.8867, FALSE),
(204, 'Lakhisarai', 'Bihar', 25.1612, 86.1367, FALSE),
(205, 'Madhepura', 'Bihar', 25.9607, 86.8892, FALSE),
(206, 'Madhubani', 'Bihar', 26.403, 86.2218, FALSE),
(207, 'Munger', 'Bihar', 25.21, 86.5261, FALSE),
(208, 'Muzaffarpur', 'Bihar', 26.1157, 85.401, FALSE),
(209, 'Nalanda', 'Bihar', 25.2191, 85.4502, FALSE),
(210, 'Nawada', 'Bihar', 24.8215, 85.5566, FALSE),
(211, 'Pashchim Champaran', 'Bihar', 27.0859, 84.3415, FALSE),
(212, 'Patna', 'Bihar', 25.4893, 85.0368, FALSE),
(213, 'Purbi Champaran', 'Bihar', 26.6164, 84.9247, FALSE),
(214, 'Purnia', 'Bihar', 25.8156, 87.4053, FALSE),
(215, 'Rohtas', 'Bihar', 24.9955, 84.0354, FALSE),
(216, 'Saharsa', 'Bihar', 25.8036, 86.5825, FALSE),
(217, 'Samastipur', 'Bihar', 25.8213, 85.8391, FALSE),
(218, 'Saran', 'Bihar', 25.8957, 84.8131, FALSE),
(219, 'Sheikhpura', 'Bihar', 25.128, 85.8496, FALSE),
(220, 'Sheohar', 'Bihar', 26.4981, 85.2964, FALSE),
(221, 'Sitamarhi', 'Bihar', 26.5851, 85.5526, FALSE),
(222, 'Siwan', 'Bihar', 26.1568, 84.3349, FALSE),
(223, 'Supaul', 'Bihar', 26.2611, 86.8139, FALSE),
(224, 'Vaishali', 'Bihar', 25.7578, 85.3681, FALSE),
(225, 'Gangtok', 'Sikkim', 27.3204, 88.5661, TRUE),
(226, 'Mangan', 'Sikkim', 27.7412, 88.5276, TRUE),
(227, 'Namchi', 'Sikkim', 27.1991, 88.4076, TRUE),
(228, 'Gyalshing', 'Sikkim', 27.4049, 88.1815, TRUE),
(229, 'Changlang', 'Arunachal Pradesh', 27.4561, 96.4157, FALSE),
(230, 'Dibang Valley', 'Arunachal Pradesh', 28.837, 95.8054, FALSE),
(231, 'East Kameng', 'Arunachal Pradesh', 27.6323, 92.9359, FALSE),
(232, 'East Siang', 'Arunachal Pradesh', 28.0489, 95.3855, FALSE),
(233, 'Kurung Kumey', 'Arunachal Pradesh', 28.06, 93.2062, FALSE),
(234, 'Lohit', 'Arunachal Pradesh', 27.8347, 96.3459, FALSE),
(235, 'Lower Dibang Valley', 'Arunachal Pradesh', 28.153, 95.7424, FALSE),
(236, 'Lower Subansiri', 'Arunachal Pradesh', 27.6198, 93.8691, FALSE),
(237, 'Papum Pare', 'Arunachal Pradesh', 27.1655, 93.5108, FALSE),
(238, 'Tawang', 'Arunachal Pradesh', 27.6114, 91.9964, FALSE),
(239, 'Tirap', 'Arunachal Pradesh', 27.0276, 95.5177, FALSE),
(240, 'Upper Siang', 'Arunachal Pradesh', 28.8509, 94.9326, FALSE),
(241, 'Upper Subansiri', 'Arunachal Pradesh', 28.2332, 94.0748, FALSE),
(242, 'West Kameng', 'Arunachal Pradesh', 27.2919, 92.3931, FALSE),
(243, 'West Siang', 'Arunachal Pradesh', 28.1944, 94.5819, FALSE),
(244, 'Dimapur', 'Nagaland', 25.8931, 93.7477, FALSE),
(245, 'Kohima', 'Nagaland', 25.7108, 94.0966, FALSE),
(246, 'Mokokchung', 'Nagaland', 26.4695, 94.5306, FALSE),
(247, 'Mon', 'Nagaland', 26.7097, 95.0174, FALSE),
(248, 'Phek', 'Nagaland', 25.6599, 94.3399, FALSE),
(249, 'Tuensang', 'Nagaland', 26.2477, 94.7839, FALSE),
(250, 'Wokha', 'Nagaland', 26.1877, 94.1915, FALSE),
(251, 'Zunheboto', 'Nagaland', 25.9947, 94.4832, FALSE),
(252, 'Bishnupur', 'Manipur', 24.5394, 93.7954, FALSE),
(253, 'Chandel', 'Manipur', 24.117, 93.9972, FALSE),
(254, 'Churachandpur', 'Manipur', 24.266, 93.6309, FALSE),
(255, 'Imphal East', 'Manipur', 24.8257, 94.0105, FALSE),
(256, 'Imphal West', 'Manipur', 24.7926, 93.8724, FALSE),
(257, 'Senapati', 'Manipur', 25.3779, 94.1155, FALSE),
(258, 'Tamenglong', 'Manipur', 25.0359, 93.5447, FALSE),
(259, 'Thoubal', 'Manipur', 24.6015, 94.0091, FALSE),
(260, 'Ukhrul', 'Manipur', 25.2075, 94.4285, FALSE),
(261, 'Aizawl', 'Mizoram', 23.7481, 92.8802, FALSE),
(262, 'Champhai', 'Mizoram', 23.1914, 93.2703, FALSE),
(263, 'Kolasib', 'Mizoram', 24.1559, 92.7277, FALSE),
(264, 'Lawngtlai', 'Mizoram', 22.3836, 92.7099, FALSE),
(265, 'Lunglei', 'Mizoram', 22.9807, 92.6501, FALSE),
(266, 'Mamit', 'Mizoram', 23.7504, 92.4536, FALSE),
(267, 'Siaha', 'Mizoram', 22.3099, 93.0408, FALSE),
(268, 'Serchhip', 'Mizoram', 23.3569, 92.9306, FALSE),
(269, 'Dhalai', 'Tripura', 23.8669, 91.9399, FALSE),
(270, 'North Tripura', 'Tripura', 24.0216, 92.2266, FALSE),
(271, 'South Tripura', 'Tripura', 23.2096, 91.6189, FALSE),
(272, 'West Tripura', 'Tripura', 23.8791, 91.4002, FALSE),
(273, 'East Garo Hills', 'Meghalaya', 25.595, 90.6034, FALSE),
(274, 'East Khasi Hills', 'Meghalaya', 25.3853, 91.7982, FALSE),
(275, 'West Jaintia Hills', 'Meghalaya', 25.547, 92.2826, FALSE),
(276, 'Ri Bhoi', 'Meghalaya', 25.8511, 91.9218, FALSE),
(277, 'South Garo Hills', 'Meghalaya', 25.2997, 90.5704, FALSE),
(278, 'West Garo Hills', 'Meghalaya', 25.7114, 90.191, FALSE),
(279, 'West Khasi Hills', 'Meghalaya', 25.5823, 91.0921, FALSE),
(280, 'Barpeta', 'Assam', 26.2923, 90.9739, FALSE),
(281, 'Bongaigaon', 'Assam', 26.3574, 90.6162, FALSE),
(282, 'Cachar', 'Assam', 24.8089, 92.8769, FALSE),
(283, 'Darrang', 'Assam', 26.3902, 91.9729, FALSE),
(284, 'Dhemaji', 'Assam', 27.5299, 94.6751, FALSE),
(285, 'Dhubri', 'Assam', 26.0403, 89.9248, FALSE),
(286, 'Dibrugarh', 'Assam', 27.3886, 95.0483, FALSE),
(287, 'Goalpara', 'Assam', 26.0675, 90.6066, FALSE),
(288, 'Golaghat', 'Assam', 26.5348, 93.9114, FALSE),
(289, 'Hailakandi', 'Assam', 24.5005, 92.6097, FALSE),
(290, 'Jorhat', 'Assam', 26.7112, 94.2632, FALSE),
(291, 'Kamrup', 'Assam', 25.9936, 91.3712, FALSE),
(292, 'Karbi Anglong', 'Assam', 26.1709, 93.4264, FALSE),
(293, 'Sribhumi', 'Assam', 24.5795, 92.3791, FALSE),
(294, 'Kokrajhar', 'Assam', 26.5276, 90.1151, FALSE),
(295, 'Lakhimpur', 'Assam', 27.1871, 94.1275, FALSE),
(296, 'Marigaon', 'Assam', 26.2807, 92.2785, FALSE),
(297, 'Nagaon', 'Assam', 26.3745, 92.7339, FALSE),
(298, 'Nalbari', 'Assam', 26.3762, 91.3789, FALSE),
(299, 'Dima Hasao', 'Assam', 25.3779, 93.031, FALSE),
(300, 'Sivasagar', 'Assam', 26.9723, 94.6581, FALSE),
(301, 'Sonitpur', 'Assam', 26.761, 92.6483, FALSE),
(302, 'Tinsukia', 'Assam', 27.5737, 95.5815, FALSE),
(303, 'North 24 Parganas', 'West Bengal', 22.7271, 88.7301, FALSE),
(304, 'South 24 Parganas', 'West Bengal', 22.2176, 88.5018, FALSE),
(305, 'Bankura', 'West Bengal', 23.1797, 87.1212, FALSE),
(306, 'Purba Bardhaman', 'West Bengal', 23.3191, 87.9749, FALSE),
(307, 'Birbhum', 'West Bengal', 23.884, 87.644, FALSE),
(308, 'Cooch Behar', 'West Bengal', 26.2826, 89.3449, FALSE),
(309, 'Darjeeling', 'West Bengal', 26.8502, 88.2966, TRUE),
(310, 'Dakshin Dinajpur', 'West Bengal', 25.3672, 88.5755, FALSE),
(311, 'Uttar Dinajpur', 'West Bengal', 25.6374, 88.2022, FALSE),
(312, 'Hooghly', 'West Bengal', 22.8624, 88.1446, FALSE),
(313, 'Howrah', 'West Bengal', 22.5438, 88.0386, FALSE),
(314, 'Jalpaiguri', 'West Bengal', 26.6826, 88.7638, FALSE),
(315, 'Kolkata', 'West Bengal', 22.524, 88.3599, FALSE),
(316, 'Malda', 'West Bengal', 25.0997, 88.076, FALSE),
(317, 'Purba Medinipur', 'West Bengal', 21.9775, 87.8109, FALSE),
(318, 'Paschim Medinipur', 'West Bengal', 22.5658, 87.4407, FALSE),
(319, 'Murshidabad', 'West Bengal', 24.1503, 88.2482, FALSE),
(320, 'Nadia', 'West Bengal', 23.4353, 88.5402, FALSE),
(321, 'Purulia', 'West Bengal', 23.2371, 86.4511, FALSE),
(322, 'Bokaro', 'Jharkhand', 23.7222, 85.9817, FALSE),
(323, 'Chatra', 'Jharkhand', 24.1657, 84.8938, FALSE),
(324, 'Deoghar', 'Jharkhand', 24.3427, 86.7336, FALSE),
(325, 'Dhanbad', 'Jharkhand', 23.8273, 86.4732, FALSE),
(326, 'Dumka', 'Jharkhand', 24.3151, 87.2729, FALSE),
(327, 'East Singhbum', 'Jharkhand', 22.5562, 86.4376, FALSE),
(328, 'Garhwa', 'Jharkhand', 24.1294, 83.6798, FALSE),
(329, 'Giridih', 'Jharkhand', 24.2835, 86.1176, FALSE),
(330, 'Godda', 'Jharkhand', 24.8587, 87.3085, FALSE),
(331, 'Gumla', 'Jharkhand', 23.087, 84.5751, FALSE),
(332, 'Hazaribagh', 'Jharkhand', 24.0618, 85.4295, FALSE),
(333, 'Jamtara', 'Jharkhand', 23.9608, 87.0227, FALSE),
(334, 'Koderma', 'Jharkhand', 24.4614, 85.6769, FALSE),
(335, 'Latehar', 'Jharkhand', 23.7188, 84.2518, FALSE),
(336, 'Lohardaga', 'Jharkhand', 23.4752, 84.6719, FALSE),
(337, 'Pakur', 'Jharkhand', 24.5951, 87.6561, FALSE),
(338, 'Palamu', 'Jharkhand', 24.2053, 84.1829, FALSE),
(339, 'Ranchi', 'Jharkhand', 23.3662, 85.3842, FALSE),
(340, 'Sahebganj', 'Jharkhand', 24.9917, 87.6771, FALSE),
(341, 'Saraikela Kharsawan', 'Jharkhand', 22.8285, 85.9938, FALSE),
(342, 'Simdega', 'Jharkhand', 22.5835, 84.4757, FALSE),
(343, 'West Singhbhum', 'Jharkhand', 22.4303, 85.5216, FALSE),
(344, 'Angul', 'Odisha', 20.8898, 84.9012, FALSE),
(345, 'Balangir', 'Odisha', 20.5772, 83.1715, FALSE),
(346, 'Balasore', 'Odisha', 21.4431, 86.7994, FALSE),
(347, 'Bargarh', 'Odisha', 21.33, 83.6065, FALSE),
(348, 'Bhadrak', 'Odisha', 20.9354, 86.7184, FALSE),
(349, 'Boudh', 'Odisha', 20.7124, 84.169, FALSE),
(350, 'Cuttack', 'Odisha', 20.5356, 85.8778, FALSE),
(351, 'Deogarh', 'Odisha', 21.467, 84.7853, FALSE),
(352, 'Dhenkanal', 'Odisha', 20.8269, 85.5239, FALSE),
(353, 'Gajapati', 'Odisha', 19.1933, 84.19, FALSE),
(354, 'Ganjam', 'Odisha', 19.6279, 84.6925, FALSE),
(355, 'Jagatsinghapur', 'Odisha', 20.2105, 86.3349, FALSE),
(356, 'Jajpur', 'Odisha', 20.8577, 86.1516, FALSE),
(357, 'Jharsuguda', 'Odisha', 21.7473, 83.8341, FALSE),
(358, 'Kalahandi', 'Odisha', 19.8676, 83.1079, FALSE),
(359, 'Kandhamal', 'Odisha', 20.1696, 84.0839, FALSE),
(360, 'Kendrapara', 'Odisha', 20.5466, 86.5992, FALSE),
(361, 'Keonjhar', 'Odisha', 21.5332, 85.7011, FALSE),
(362, 'Khordha', 'Odisha', 20.1327, 85.5259, FALSE),
(363, 'Koraput', 'Odisha', 18.8129, 82.7197, FALSE),
(364, 'Malkangiri', 'Odisha', 18.3019, 81.9969, FALSE),
(365, 'Mayurbhanj', 'Odisha', 21.8954, 86.4086, FALSE),
(366, 'Nabarangpur', 'Odisha', 19.5766, 82.3304, FALSE),
(367, 'Nayagarh', 'Odisha', 20.2147, 85.0014, FALSE),
(368, 'Nuapada', 'Odisha', 20.232, 82.5976, FALSE),
(369, 'Puri', 'Odisha', 19.9281, 85.7493, FALSE),
(370, 'Rayagada', 'Odisha', 19.367, 83.5114, FALSE),
(371, 'Sambalpur', 'Odisha', 21.4491, 84.1614, FALSE),
(372, 'Sonepur', 'Odisha', 20.9541, 83.8195, FALSE),
(373, 'Sundargarh', 'Odisha', 22.1717, 84.7476, FALSE),
(374, 'Bastar', 'Chhattisgarh', 19.1023, 81.884, FALSE),
(375, 'Bilaspur', 'Chhattisgarh', 22.1592, 82.1115, FALSE),
(376, 'Dakshin Bastar Dantewada', 'Chhattisgarh', 18.7982, 81.3906, FALSE),
(377, 'Dhamtari', 'Chhattisgarh', 20.6669, 81.7558, FALSE),
(378, 'Durg', 'Chhattisgarh', 21.2203, 81.3833, FALSE),
(379, 'Janjgir-Champa', 'Chhattisgarh', 21.9464, 82.5505, FALSE),
(380, 'Jashpur', 'Chhattisgarh', 22.807, 83.8946, FALSE),
(381, 'Uttar Bastar Kanker', 'Chhattisgarh', 20.1497, 81.0975, FALSE),
(382, 'Kabeerdham', 'Chhattisgarh', 22.09, 81.2269, FALSE),
(383, 'Korba', 'Chhattisgarh', 22.5343, 82.6087, FALSE),
(384, 'Korea', 'Chhattisgarh', 23.4597, 82.489, FALSE),
(385, 'Mahasamund', 'Chhattisgarh', 21.1025, 82.4459, FALSE),
(386, 'Raigarh', 'Chhattisgarh', 22.2267, 83.3366, FALSE),
(387, 'Raipur', 'Chhattisgarh', 21.2858, 81.8201, FALSE),
(388, 'Rajnandgaon', 'Chhattisgarh', 21.0891, 80.7871, FALSE),
(389, 'Surguja', 'Chhattisgarh', 22.9671, 83.2656, FALSE),
(390, 'Anuppur', 'Madhya Pradesh', 23.0621, 81.7479, FALSE),
(391, 'Ashoknagar', 'Madhya Pradesh', 24.6209, 77.8804, FALSE),
(392, 'Balaghat', 'Madhya Pradesh', 21.9047, 80.3709, FALSE),
(393, 'Barwani', 'Madhya Pradesh', 21.8151, 75.0109, FALSE),
(394, 'Betul', 'Madhya Pradesh', 21.8787, 77.872, FALSE),
(395, 'Bhind', 'Madhya Pradesh', 26.4824, 78.6892, FALSE),
(396, 'Bhopal', 'Madhya Pradesh', 23.2899, 77.3898, FALSE),
(397, 'Burhanpur', 'Madhya Pradesh', 21.3707, 76.3692, FALSE),
(398, 'Chhatarpur', 'Madhya Pradesh', 24.8062, 79.6501, FALSE),
(399, 'Chhindwara', 'Madhya Pradesh', 22.2165, 78.8918, FALSE),
(400, 'Damoh', 'Madhya Pradesh', 23.824, 79.5375, FALSE),
(401, 'Datia', 'Madhya Pradesh', 25.8079, 78.5988, FALSE),
(402, 'Dewas', 'Madhya Pradesh', 22.6338, 76.4322, FALSE),
(403, 'Dhar', 'Madhya Pradesh', 22.4926, 75.1082, FALSE),
(404, 'Dindori', 'Madhya Pradesh', 22.9694, 81.0056, FALSE),
(405, 'Khandwa (East Nimar)', 'Madhya Pradesh', 21.9327, 76.5619, FALSE),
(406, 'Guna', 'Madhya Pradesh', 24.5471, 77.2714, FALSE),
(407, 'Gwalior', 'Madhya Pradesh', 26.0396, 78.1461, FALSE),
(408, 'Harda', 'Madhya Pradesh', 22.2324, 77.1235, FALSE),
(409, 'Narmadapuram', 'Madhya Pradesh', 22.5821, 77.9928, FALSE),
(410, 'Indore', 'Madhya Pradesh', 22.7598, 75.8489, FALSE),
(411, 'Jabalpur', 'Madhya Pradesh', 23.2638, 79.9554, FALSE),
(412, 'Jhabua', 'Madhya Pradesh', 22.9107, 74.6577, FALSE),
(413, 'Katni', 'Madhya Pradesh', 23.7326, 80.4121, FALSE),
(414, 'Khargone (West Nimar)', 'Madhya Pradesh', 21.9186, 75.7715, FALSE),
(415, 'Mandla', 'Madhya Pradesh', 22.6009, 80.5221, FALSE),
(416, 'Mandsaur', 'Madhya Pradesh', 24.1149, 75.3205, FALSE),
(417, 'Morena', 'Madhya Pradesh', 26.4819, 77.9787, FALSE),
(418, 'Narsimhapur', 'Madhya Pradesh', 22.9737, 79.0578, FALSE),
(419, 'Neemuch', 'Madhya Pradesh', 24.5586, 75.1222, FALSE),
(420, 'Panna', 'Madhya Pradesh', 24.5506, 80.1993, FALSE),
(421, 'Raisen', 'Madhya Pradesh', 23.155, 78.2077, FALSE),
(422, 'Rajgarh', 'Madhya Pradesh', 23.8545, 76.7312, FALSE),
(423, 'Ratlam', 'Madhya Pradesh', 23.4103, 74.9558, FALSE),
(424, 'Rewa', 'Madhya Pradesh', 24.7899, 81.4165, FALSE),
(425, 'Sagar', 'Madhya Pradesh', 23.8544, 78.7597, FALSE),
(426, 'Satna', 'Madhya Pradesh', 24.6613, 80.7797, FALSE),
(427, 'Sehore', 'Madhya Pradesh', 22.9078, 77.196, FALSE),
(428, 'Seoni', 'Madhya Pradesh', 22.317, 79.6892, FALSE),
(429, 'Shahdol', 'Madhya Pradesh', 23.676, 81.4285, FALSE),
(430, 'Shajapur', 'Madhya Pradesh', 23.3695, 76.5629, FALSE),
(431, 'Sheopur', 'Madhya Pradesh', 25.757, 77.0031, FALSE),
(432, 'Shivpuri', 'Madhya Pradesh', 25.3611, 77.7934, FALSE),
(433, 'Sidhi', 'Madhya Pradesh', 24.2822, 81.7297, FALSE),
(434, 'Tikamgarh', 'Madhya Pradesh', 24.8832, 79.0161, FALSE),
(435, 'Ujjain', 'Madhya Pradesh', 23.3309, 75.669, FALSE),
(436, 'Umaria', 'Madhya Pradesh', 23.5108, 81.0012, FALSE),
(437, 'Vidisha', 'Madhya Pradesh', 23.9108, 77.8317, FALSE),
(438, 'Ahmedabad', 'Gujarat', 22.772, 72.297, FALSE),
(439, 'Amreli', 'Gujarat', 21.4192, 71.2213, FALSE),
(440, 'Anand', 'Gujarat', 22.4042, 72.7731, FALSE),
(441, 'Banas Kantha', 'Gujarat', 24.241, 72.3796, FALSE),
(442, 'Bharuch', 'Gujarat', 21.8299, 72.8816, FALSE),
(443, 'Bhavnagar', 'Gujarat', 21.5642, 71.9043, FALSE),
(444, 'Dangs', 'Gujarat', 20.8004, 73.6967, FALSE),
(445, 'Dahod', 'Gujarat', 22.8603, 74.1127, FALSE),
(446, 'Gandhinagar', 'Gujarat', 23.2505, 72.6893, FALSE),
(447, 'Jamnagar', 'Gujarat', 22.248, 70.1828, FALSE),
(448, 'Junagadh', 'Gujarat', 21.3615, 70.462, FALSE),
(449, 'Kachchh', 'Gujarat', 23.5334, 69.6883, FALSE),
(450, 'Kheda', 'Gujarat', 22.9043, 73.0215, FALSE),
(451, 'Mahesana', 'Gujarat', 23.6583, 72.4809, FALSE),
(452, 'Narmada', 'Gujarat', 21.7389, 73.648, FALSE),
(453, 'Navsari', 'Gujarat', 20.8716, 72.9833, FALSE),
(454, 'Panch Mahals', 'Gujarat', 22.7167, 73.6139, FALSE),
(455, 'Patan', 'Gujarat', 23.6662, 71.6962, FALSE),
(456, 'Porbandar', 'Gujarat', 21.623, 69.7899, FALSE),
(457, 'Rajkot', 'Gujarat', 22.0385, 70.8178, FALSE),
(458, 'Sabar Kantha', 'Gujarat', 23.804, 73.0051, FALSE),
(459, 'Surat', 'Gujarat', 21.2689, 73.0711, FALSE),
(460, 'Surendranagar', 'Gujarat', 22.7658, 71.5931, FALSE),
(461, 'Vadodara', 'Gujarat', 22.2403, 73.2602, FALSE),
(462, 'Valsad', 'Gujarat', 20.4613, 73.1799, FALSE),
(463, 'Daman', 'Dadra,Nagar Haveli,Daman & Diu', 20.3982, 72.8538, FALSE),
(464, 'Diu', 'Dadra,Nagar Haveli,Daman & Diu', 20.725, 70.919, FALSE),
(465, 'Dadra And Nagar Haveli', 'Dadra,Nagar Haveli,Daman & Diu', 20.2737, 73.0723, FALSE),
(466, 'Ahilyanagar', 'Maharashtra', 19.2558, 74.6381, FALSE),
(467, 'Akola', 'Maharashtra', 20.6928, 77.0172, FALSE),
(468, 'Amravati', 'Maharashtra', 21.0729, 77.7345, FALSE),
(469, 'Chhatrapati Sambhajinagar', 'Maharashtra', 20.0211, 75.2625, FALSE),
(470, 'Beed', 'Maharashtra', 18.9641, 75.8407, FALSE),
(471, 'Bhandara', 'Maharashtra', 21.1071, 79.7624, FALSE),
(472, 'Buldhana', 'Maharashtra', 20.5359, 76.3937, FALSE),
(473, 'Chandrapur', 'Maharashtra', 20.1206, 79.4441, FALSE),
(474, 'Dhule', 'Maharashtra', 21.0854, 74.6259, FALSE),
(475, 'Gadchiroli', 'Maharashtra', 19.7775, 80.131, FALSE),
(476, 'Gondia', 'Maharashtra', 21.1923, 80.2666, FALSE),
(477, 'Hingoli', 'Maharashtra', 19.6421, 77.1559, FALSE),
(478, 'Jalgaon', 'Maharashtra', 20.9648, 75.4698, FALSE),
(479, 'Jalna', 'Maharashtra', 19.7353, 75.8875, FALSE),
(480, 'Kolhapur', 'Maharashtra', 16.3444, 74.115, FALSE),
(481, 'Latur', 'Maharashtra', 18.373, 76.7521, FALSE),
(482, 'Mumbai', 'Maharashtra', 18.9896, 72.8339, FALSE),
(483, 'Mumbai Suburban', 'Maharashtra', 19.1325, 72.8906, FALSE),
(484, 'Nagpur', 'Maharashtra', 21.1782, 79.085, FALSE),
(485, 'Nanded', 'Maharashtra', 19.0058, 77.4622, FALSE),
(486, 'Nandurbar', 'Maharashtra', 21.7268, 74.2318, FALSE),
(487, 'Nashik', 'Maharashtra', 20.3234, 74.0906, FALSE),
(488, 'Dharashiv', 'Maharashtra', 18.2277, 76.1129, FALSE),
(489, 'Parbhani', 'Maharashtra', 19.2568, 76.6528, FALSE),
(490, 'Pune', 'Maharashtra', 18.6046, 73.9616, FALSE),
(491, 'Raigad', 'Maharashtra', 18.4736, 73.1464, FALSE),
(492, 'Ratnagiri', 'Maharashtra', 17.4319, 73.4261, FALSE),
(493, 'Sangli', 'Maharashtra', 17.0724, 74.6393, FALSE),
(494, 'Satara', 'Maharashtra', 17.7269, 74.1449, FALSE),
(495, 'Sindhudurg', 'Maharashtra', 16.16, 73.6539, FALSE),
(496, 'Solapur', 'Maharashtra', 17.7907, 75.4831, FALSE),
(497, 'Thane', 'Maharashtra', 19.3568, 73.3259, FALSE),
(498, 'Wardha', 'Maharashtra', 20.7865, 78.5745, FALSE),
(499, 'Washim', 'Maharashtra', 20.2196, 77.2229, FALSE),
(500, 'Yavatmal', 'Maharashtra', 20.2201, 78.1585, FALSE),
(501, 'Adilabad', 'Telangana', 19.5199, 78.566, FALSE),
(502, 'Ananthapuramu', 'Andhra Pradesh', 14.8445, 77.3918, FALSE),
(503, 'Chittoor', 'Andhra Pradesh', 13.2952, 78.8442, FALSE),
(504, 'Y.S.R. Kadapa', 'Andhra Pradesh', 14.63, 78.654, FALSE),
(505, 'East Godavari', 'Andhra Pradesh', 17.067, 81.7399, FALSE),
(506, 'Guntur', 'Andhra Pradesh', 16.3232, 80.4852, FALSE),
(507, 'Hyderabad', 'Telangana', 17.3951, 78.4702, FALSE),
(508, 'Karimnagar', 'Telangana', 18.3267, 79.2846, FALSE),
(509, 'Khammam', 'Telangana', 17.248, 80.3393, FALSE),
(510, 'Krishna', 'Andhra Pradesh', 16.2421, 81.0018, FALSE),
(511, 'Kurnool', 'Andhra Pradesh', 15.632, 77.5189, FALSE),
(512, 'Mahabubnagar', 'Telangana', 16.7238, 77.9404, FALSE),
(513, 'Medak', 'Telangana', 17.9671, 78.2879, FALSE),
(514, 'Nalgonda', 'Telangana', 16.8765, 79.1931, FALSE),
(515, 'Sri Potti Sriramulu Nellore', 'Andhra Pradesh', 14.6827, 79.685, FALSE),
(516, 'Nizamabad', 'Telangana', 18.718, 78.2174, FALSE),
(517, 'Prakasam', 'Andhra Pradesh', 15.5187, 79.9628, FALSE),
(518, 'Ranga Reddy', 'Telangana', 17.087, 78.4442, FALSE),
(519, 'Srikakulam', 'Andhra Pradesh', 18.585, 84.1162, FALSE),
(520, 'Visakhapatnam', 'Andhra Pradesh', 17.8192, 83.2898, FALSE),
(521, 'Vizianagaram', 'Andhra Pradesh', 18.2807, 83.4226, FALSE),
(522, 'Warangal', 'Telangana', 17.8662, 79.7512, FALSE),
(523, 'West Godavari', 'Andhra Pradesh', 16.546, 81.6324, FALSE),
(524, 'Bagalkote', 'Karnataka', 16.1807, 75.6507, FALSE),
(525, 'Bengaluru Urban', 'Karnataka', 12.9604, 77.5949, FALSE),
(526, 'Bengaluru Rural', 'Karnataka', 13.3316, 77.4967, FALSE),
(527, 'Belagavi', 'Karnataka', 16.0695, 74.8221, FALSE),
(528, 'Ballari', 'Karnataka', 15.2802, 76.8179, FALSE),
(529, 'Bidar', 'Karnataka', 17.9385, 77.2322, FALSE),
(530, 'Vijayapura', 'Karnataka', 16.7845, 75.9736, FALSE),
(531, 'Chamarajanagar', 'Karnataka', 12.0126, 77.2101, FALSE),
(532, 'Chikkamagaluru', 'Karnataka', 13.4632, 75.6842, FALSE),
(533, 'Chitradurga', 'Karnataka', 14.1442, 76.5265, FALSE),
(534, 'Dakshina Kannada', 'Karnataka', 12.8724, 75.261, FALSE),
(535, 'Davanagere', 'Karnataka', 14.3333, 75.9064, FALSE),
(536, 'Dharwad', 'Karnataka', 15.3902, 75.1523, FALSE),
(537, 'Gadag', 'Karnataka', 15.3018, 75.6847, FALSE),
(538, 'Kalaburagi', 'Karnataka', 17.2604, 76.869, FALSE),
(539, 'Hassan', 'Karnataka', 13.0002, 76.1094, FALSE),
(540, 'Haveri', 'Karnataka', 14.7388, 75.4165, FALSE),
(541, 'Kodagu', 'Karnataka', 12.3004, 75.7523, FALSE),
(542, 'Kolar', 'Karnataka', 13.1129, 78.2304, FALSE),
(543, 'Koppal', 'Karnataka', 15.5621, 76.2225, FALSE),
(544, 'Mandya', 'Karnataka', 12.6278, 76.7777, FALSE),
(545, 'Mysuru', 'Karnataka', 12.1963, 76.4299, FALSE),
(546, 'Raichur', 'Karnataka', 16.1213, 76.8547, FALSE),
(547, 'Shivamogga', 'Karnataka', 14.0199, 75.1645, FALSE),
(548, 'Tumakuru', 'Karnataka', 13.4273, 76.9015, FALSE),
(549, 'Udupi', 'Karnataka', 13.4983, 74.872, FALSE),
(550, 'Uttara Kannada', 'Karnataka', 14.7922, 74.6195, FALSE),
(551, 'North Goa', 'Goa', 15.5949, 73.8713, FALSE),
(552, 'South Goa', 'Goa', 15.3377, 73.9813, FALSE),
(553, 'Lakshadweep District', 'Lakshadweep', 8.2701, 73.0441, FALSE),
(554, 'Alappuzha', 'Kerala', 9.2399, 76.5087, FALSE),
(555, 'Ernakulam', 'Kerala', 10.0844, 76.5458, FALSE),
(556, 'Idukki', 'Kerala', 9.8395, 77.0298, FALSE),
(557, 'Kannur', 'Kerala', 11.9962, 75.5228, FALSE),
(558, 'Kasaragod', 'Kerala', 12.4456, 75.1637, FALSE),
(559, 'Kollam', 'Kerala', 8.9672, 76.9039, FALSE),
(560, 'Kottayam', 'Kerala', 9.6392, 76.6513, FALSE),
(561, 'Kozhikode', 'Kerala', 11.4715, 75.8398, FALSE),
(562, 'Malappuram', 'Kerala', 11.1149, 76.1311, FALSE),
(563, 'Palakkad', 'Kerala', 10.7546, 76.6429, FALSE),
(564, 'Pathanamthitta', 'Kerala', 9.2927, 76.8598, FALSE),
(565, 'Thiruvananthapuram', 'Kerala', 8.6095, 77.0122, FALSE),
(566, 'Thrissur', 'Kerala', 10.4585, 76.2829, FALSE),
(567, 'Wayanad', 'Kerala', 11.7027, 76.0982, FALSE),
(568, 'Chennai', 'Tamil Nadu', 13.0653, 80.2247, FALSE),
(569, 'Coimbatore', 'Tamil Nadu', 10.9529, 76.9896, FALSE),
(570, 'Cuddalore', 'Tamil Nadu', 11.5122, 79.5329, FALSE),
(571, 'Dharmapuri', 'Tamil Nadu', 12.1537, 78.1149, FALSE),
(572, 'Dindigul', 'Tamil Nadu', 10.3999, 77.8268, FALSE),
(573, 'Erode', 'Tamil Nadu', 11.532, 77.2643, FALSE),
(574, 'Kancheepuram', 'Tamil Nadu', 12.8565, 79.8102, FALSE),
(575, 'Kanniyakumari', 'Tamil Nadu', 8.3081, 77.3596, FALSE),
(576, 'Karur', 'Tamil Nadu', 10.9294, 78.0532, FALSE),
(577, 'Krishnagiri', 'Tamil Nadu', 12.6274, 78.0757, FALSE),
(578, 'Madurai', 'Tamil Nadu', 9.884, 77.9329, FALSE),
(579, 'Nagapattinam', 'Tamil Nadu', 10.6129, 79.7697, FALSE),
(580, 'Namakkal', 'Tamil Nadu', 11.3188, 78.1357, FALSE),
(581, 'Perambalur', 'Tamil Nadu', 11.2755, 78.8934, FALSE),
(582, 'Pudukkottai', 'Tamil Nadu', 10.403, 78.8969, FALSE),
(583, 'Ramanathapuram', 'Tamil Nadu', 9.3557, 78.606, FALSE),
(584, 'Salem', 'Tamil Nadu', 11.7285, 78.1358, FALSE),
(585, 'Sivaganga', 'Tamil Nadu', 9.9119, 78.6216, FALSE),
(586, 'Thanjavur', 'Tamil Nadu', 10.7544, 79.1748, FALSE),
(587, 'The Nilgiris', 'Tamil Nadu', 11.4604, 76.6634, FALSE),
(588, 'Theni', 'Tamil Nadu', 9.8918, 77.4384, FALSE),
(589, 'Thiruvallur', 'Tamil Nadu', 13.2048, 79.9717, FALSE),
(590, 'Thiruvarur', 'Tamil Nadu', 10.6817, 79.5185, FALSE),
(591, 'Tiruchirappalli', 'Tamil Nadu', 11.0253, 78.5664, FALSE),
(592, 'Tirunelveli', 'Tamil Nadu', 8.5762, 77.5936, FALSE),
(593, 'Tiruvannamalai', 'Tamil Nadu', 12.4474, 79.0168, FALSE),
(594, 'Thoothukkudi', 'Tamil Nadu', 8.9476, 77.9895, FALSE),
(595, 'Vellore', 'Tamil Nadu', 12.9072, 79.0401, FALSE),
(596, 'Viluppuram', 'Tamil Nadu', 12.1665, 79.5132, FALSE),
(597, 'Virudhunagar', 'Tamil Nadu', 9.4586, 77.9084, FALSE),
(598, 'Karaikal', 'Puducherry', 10.9412, 79.8069, FALSE),
(600, 'Puducherry', 'Puducherry', 11.9269, 79.7897, FALSE),
(602, 'South Andamans', 'Andaman & Nicobar', 11.7966, 92.6174, FALSE),
(603, 'Nicobars', 'Andaman & Nicobar', 7.0782, 93.7884, FALSE),
(604, 'Nuh', 'Haryana', 27.9836, 77.0456, FALSE),
(605, 'Barnala', 'Punjab', 30.3878, 75.4986, FALSE),
(606, 'Khunti', 'Jharkhand', 23.0277, 85.2484, FALSE),
(607, 'Ramgarh', 'Jharkhand', 23.6594, 85.5343, FALSE),
(608, 'S.A.S Nagar', 'Punjab', 30.7202, 76.6367, FALSE),
(609, 'Tarn Taran', 'Punjab', 31.3365, 74.8404, FALSE),
(610, 'Ariyalur', 'Tamil Nadu', 11.1614, 79.2464, FALSE),
(611, 'Arwal', 'Bihar', 25.1647, 84.6766, FALSE),
(612, 'Chirang', 'Assam', 26.653, 90.5861, FALSE),
(613, 'Peren', 'Nagaland', 25.498, 93.6145, FALSE),
(614, 'Kiphire', 'Nagaland', 25.8776, 94.817, FALSE),
(615, 'Longleng', 'Nagaland', 26.5474, 94.8, FALSE),
(616, 'Baksa', 'Assam', 26.681, 91.3265, FALSE),
(617, 'Udalguri', 'Assam', 26.7218, 91.9515, FALSE),
(618, 'Kamrup Metro', 'Assam', 26.1462, 91.9427, FALSE),
(619, 'Palwal', 'Haryana', 28.0603, 77.3292, FALSE),
(620, 'Kishtwar', 'Jammu & Kashmir', 33.543, 75.9024, FALSE),
(621, 'Ramban', 'Jammu & Kashmir', 33.3077, 75.1899, FALSE),
(622, 'Kulgam', 'Jammu & Kashmir', 33.6005, 75.0026, FALSE),
(623, 'Bandipora', 'Jammu & Kashmir', 34.621, 74.8235, FALSE),
(624, 'Samba', 'Jammu & Kashmir', 32.5827, 75.0909, FALSE),
(625, 'Shopian', 'Jammu & Kashmir', 33.7221, 74.8369, FALSE),
(626, 'Ganderbal', 'Jammu & Kashmir', 34.2621, 75.0324, FALSE),
(627, 'Reasi', 'Jammu & Kashmir', 33.2389, 74.8314, FALSE),
(628, 'Anjaw', 'Arunachal Pradesh', 28.071, 96.8498, FALSE),
(629, 'Pratapgarh', 'Rajasthan', 24.0339, 74.6553, FALSE),
(630, 'Chikkaballapura', 'Karnataka', 13.5745, 77.8362, FALSE),
(631, 'Bengaluru South', 'Karnataka', 12.6731, 77.3268, FALSE),
(632, 'North And Middle Andaman', 'Andaman & Nicobar', 13.2312, 92.9309, FALSE),
(633, 'Kasganj', 'Uttar Pradesh', 27.7636, 78.8367, FALSE),
(634, 'Tiruppur', 'Tamil Nadu', 10.8588, 77.491, FALSE),
(635, 'Yadgir', 'Karnataka', 16.696, 77.1542, FALSE),
(636, 'Bijapur', 'Chhattisgarh', 18.8612, 80.8015, FALSE),
(637, 'Narayanpur', 'Chhattisgarh', 19.5217, 81.0838, FALSE),
(638, 'Singrauli', 'Madhya Pradesh', 24.2159, 82.4199, FALSE),
(639, 'Alirajpur', 'Madhya Pradesh', 22.248, 74.3534, FALSE),
(640, 'Amethi', 'Uttar Pradesh', 26.347, 81.6771, FALSE),
(641, 'Tapi', 'Gujarat', 21.1071, 73.4475, FALSE),
(642, 'Sukma', 'Chhattisgarh', 18.2184, 81.3097, FALSE),
(643, 'Kondagaon', 'Chhattisgarh', 19.7594, 81.6932, FALSE),
(644, 'Balodabazar-Bhatapara', 'Chhattisgarh', 21.5348, 82.3971, FALSE),
(645, 'Gariyaband', 'Chhattisgarh', 20.5986, 82.1769, FALSE),
(646, 'Balod', 'Chhattisgarh', 20.7415, 81.1886, FALSE),
(647, 'Mungeli', 'Chhattisgarh', 22.1344, 81.6942, FALSE),
(648, 'Surajpur', 'Chhattisgarh', 23.4302, 82.9658, FALSE),
(649, 'Balrampur-Ramanujganj', 'Chhattisgarh', 23.621, 83.5235, FALSE),
(650, 'Bemetara', 'Chhattisgarh', 21.7106, 81.5142, FALSE),
(651, 'Fazilka', 'Punjab', 30.2929, 74.1197, FALSE),
(652, 'Khowai', 'Tripura', 23.947, 91.6581, FALSE),
(653, 'Sepahijala', 'Tripura', 23.5881, 91.3055, FALSE),
(654, 'Gomati', 'Tripura', 23.5468, 91.6227, FALSE),
(655, 'Unakoti', 'Tripura', 24.2002, 92.0424, FALSE),
(656, 'North Garo Hills', 'Meghalaya', 25.8269, 90.4851, FALSE),
(657, 'East Jaintia Hills', 'Meghalaya', 25.2728, 92.4643, FALSE),
(658, 'South West Khasi Hills', 'Meghalaya', 25.3079, 91.2396, FALSE),
(659, 'Sambhal', 'Uttar Pradesh', 28.447, 78.5584, FALSE),
(660, 'Shamli', 'Uttar Pradesh', 29.494, 77.2835, FALSE),
(661, 'Hapur', 'Uttar Pradesh', 28.6847, 77.7563, FALSE),
(662, 'Pathankot', 'Punjab', 32.3092, 75.609, FALSE),
(663, 'South West Garo Hills', 'Meghalaya', 25.4456, 89.9854, FALSE),
(664, 'Alipurduar', 'West Bengal', 26.6455, 89.4634, FALSE),
(665, 'Palghar', 'Maharashtra', 19.7938, 73.0121, FALSE),
(666, 'Longding', 'Arunachal Pradesh', 26.8201, 95.3322, FALSE),
(667, 'Agar-Malwa', 'Madhya Pradesh', 23.8025, 76.078, FALSE),
(668, 'Chhotaudepur', 'Gujarat', 22.199, 73.8896, FALSE),
(669, 'Mahisagar', 'Gujarat', 23.2478, 73.6829, FALSE),
(670, 'South East', 'Delhi', 28.5394, 77.2764, FALSE),
(672, 'Arvalli', 'Gujarat', 23.4549, 73.34, FALSE),
(673, 'Morbi', 'Gujarat', 22.8396, 70.8681, FALSE),
(674, 'Devbhumi Dwarka', 'Gujarat', 22.1212, 69.4603, FALSE),
(675, 'Gir Somnath', 'Gujarat', 20.9245, 70.6062, FALSE),
(676, 'Botad', 'Gujarat', 22.152, 71.6636, FALSE),
(677, 'Kra Daadi', 'Arunachal Pradesh', 28.0184, 93.741, FALSE),
(678, 'Namsai', 'Arunachal Pradesh', 27.7069, 96.0117, FALSE),
(679, 'Siang', 'Arunachal Pradesh', 28.4055, 94.8249, FALSE),
(680, 'Nirmal', 'Telangana', 19.0971, 78.0687, FALSE),
(681, 'Jagitial', 'Telangana', 18.8322, 78.8779, FALSE),
(682, 'Peddapalli', 'Telangana', 18.6202, 79.4537, FALSE),
(683, 'Rajanna Sircilla', 'Telangana', 18.4237, 78.7636, FALSE),
(684, 'Mancherial', 'Telangana', 19.0, 79.5535, FALSE),
(685, 'Kamareddy', 'Telangana', 18.3006, 78.07, FALSE),
(686, 'Hanumakonda', 'Telangana', 18.0542, 79.4871, FALSE),
(687, 'Jayashankar Bhupalapally', 'Telangana', 18.5577, 79.9507, FALSE),
(688, 'Mahabubabad', 'Telangana', 17.6425, 80.0373, FALSE),
(689, 'Jangoan', 'Telangana', 17.728, 79.2843, FALSE),
(690, 'Bhadradri Kothagudem', 'Telangana', 17.7261, 80.6216, FALSE),
(691, 'Sangareddy', 'Telangana', 17.783, 77.7646, FALSE),
(692, 'Siddipet', 'Telangana', 18.0369, 78.8469, FALSE),
(693, 'Wanaparthy', 'Telangana', 16.294, 78.0259, FALSE),
(694, 'Nagarkurnool', 'Telangana', 16.3366, 78.5735, FALSE),
(695, 'Jogulamba Gadwal', 'Telangana', 16.0737, 77.7672, FALSE),
(696, 'Suryapet', 'Telangana', 17.0108, 79.7891, FALSE),
(697, 'Yadadri Bhuvanagiri', 'Telangana', 17.4546, 78.9763, FALSE),
(698, 'Vikarabad', 'Telangana', 17.2463, 77.7508, FALSE),
(699, 'Kumuram Bheem Asifabad', 'Telangana', 19.3831, 79.7036, FALSE),
(700, 'Medchal Malkajgiri', 'Telangana', 17.5661, 78.5683, FALSE),
(701, 'Charkhi Dadri', 'Haryana', 28.5588, 76.1592, FALSE),
(702, 'Kalimpong', 'West Bengal', 27.0614, 88.6081, TRUE),
(703, 'Jhargram', 'West Bengal', 22.3911, 86.9788, FALSE),
(704, 'Paschim Bardhaman', 'West Bengal', 23.625, 87.2819, FALSE),
(705, 'Biswanath', 'Assam', 26.805, 93.1887, FALSE),
(706, 'Majuli', 'Assam', 26.9827, 94.2788, FALSE),
(707, 'South Salmara Mancachar', 'Assam', 25.8123, 89.8888, FALSE),
(708, 'Charaideo', 'Assam', 27.0454, 95.0452, FALSE),
(709, 'Hojai', 'Assam', 25.9866, 92.9815, FALSE),
(710, 'West Karbi Anglong', 'Assam', 25.7979, 92.5903, FALSE),
(711, 'Kakching', 'Manipur', 24.4539, 93.9038, FALSE),
(712, 'Kangpokpi', 'Manipur', 25.0995, 93.8585, FALSE),
(713, 'Jiribam', 'Manipur', 24.7324, 93.1329, FALSE),
(714, 'Noney', 'Manipur', 24.6765, 93.4597, FALSE),
(715, 'Pherzawl', 'Manipur', 24.3179, 93.2161, FALSE),
(716, 'Tengnoupal', 'Manipur', 24.4201, 94.2344, FALSE),
(717, 'Kamjong', 'Manipur', 24.7668, 94.4096, FALSE),
(718, 'Kamle', 'Arunachal Pradesh', 27.7092, 94.0865, FALSE),
(719, 'Lower Siang', 'Arunachal Pradesh', 27.7463, 94.6169, FALSE),
(720, 'Mulugu', 'Telangana', 18.304, 80.4249, FALSE),
(721, 'Narayanpet', 'Telangana', 16.6393, 77.6109, FALSE),
(722, 'Niwari', 'Madhya Pradesh', 25.2413, 78.6968, FALSE),
(723, 'Pakke Kessang', 'Arunachal Pradesh', 27.0636, 93.0563, FALSE),
(724, 'Leparada', 'Arunachal Pradesh', 27.9255, 94.7161, FALSE),
(725, 'Shi Yomi', 'Arunachal Pradesh', 28.6749, 94.2595, FALSE),
(726, 'Hnahthial', 'Mizoram', 22.9414, 92.9999, FALSE),
(727, 'Saitual', 'Mizoram', 23.9144, 93.1629, FALSE),
(728, 'Khawzawl', 'Mizoram', 23.515, 93.1689, FALSE),
(729, 'Kallakurichi', 'Tamil Nadu', 11.8116, 79.0318, FALSE),
(730, 'Chengalpattu', 'Tamil Nadu', 12.5049, 80.0023, FALSE),
(731, 'Ranipet', 'Tamil Nadu', 12.9773, 79.4565, FALSE),
(732, 'Tirupathur', 'Tamil Nadu', 12.5912, 78.6576, FALSE),
(733, 'Tenkasi', 'Tamil Nadu', 9.0925, 77.4599, FALSE),
(734, 'Gaurela-Pendra-Marwahi', 'Chhattisgarh', 22.8038, 81.9938, FALSE),
(735, 'Mayiladuthurai', 'Tamil Nadu', 11.1504, 79.7115, FALSE),
(736, 'Noklak', 'Nagaland', 26.0516, 95.0605, FALSE),
(737, 'Malerkotla', 'Punjab', 30.5306, 75.877, FALSE),
(738, 'Vijayanagara', 'Karnataka', 14.9113, 76.1698, FALSE),
(739, 'Bajali', 'Assam', 26.4984, 91.155, FALSE),
(740, 'Eastern West Khasi Hills', 'Meghalaya', 25.6511, 91.5611, FALSE),
(741, 'Pakyong', 'Sikkim', 27.2417, 88.7225, TRUE),
(742, 'Soreng', 'Sikkim', 27.187, 88.1839, TRUE),
(743, 'Parvathipuram Manyam', 'Andhra Pradesh', 18.8545, 83.5692, FALSE),
(744, 'Anakapalli', 'Andhra Pradesh', 17.6559, 82.8045, FALSE),
(745, 'Alluri Sitharama Raju', 'Andhra Pradesh', 18.0462, 82.5412, FALSE),
(746, 'Kakinada', 'Andhra Pradesh', 17.1765, 82.2382, FALSE),
(747, 'Dr. B.R. Ambedkar Konaseema', 'Andhra Pradesh', 16.6492, 81.9936, FALSE),
(748, 'Eluru', 'Andhra Pradesh', 16.9947, 81.1009, FALSE),
(749, 'Ntr', 'Andhra Pradesh', 16.7405, 80.276, FALSE),
(750, 'Bapatla', 'Andhra Pradesh', 15.8824, 80.1194, FALSE),
(751, 'Palnadu', 'Andhra Pradesh', 16.3766, 79.805, FALSE),
(752, 'Tirupati', 'Andhra Pradesh', 13.7476, 79.756, FALSE),
(753, 'Annamayya', 'Andhra Pradesh', 13.9327, 78.7666, FALSE),
(754, 'Sri Sathya Sai', 'Andhra Pradesh', 14.2089, 77.7835, FALSE),
(755, 'Nandyal', 'Andhra Pradesh', 15.4241, 78.4347, FALSE),
(756, 'Tamulpur', 'Assam', 26.6745, 91.627, FALSE),
(757, 'Tseminyu', 'Nagaland', 25.9374, 94.1866, FALSE),
(758, 'Chumoukedima', 'Nagaland', 25.7425, 93.7877, FALSE),
(759, 'Khairagarh-Chhuikhadan-Gandai', 'Chhattisgarh', 21.5327, 80.9398, FALSE),
(760, 'Manendragarh-Chirmiri-Bharatpur MCB', 'Chhattisgarh', 23.5983, 82.0877, FALSE),
(761, 'Mohla-Manpur-Ambagarh Chouki', 'Chhattisgarh', 20.5054, 80.763, FALSE),
(762, 'Sakti', 'Chhattisgarh', 21.8522, 82.9567, FALSE),
(763, 'Sarangarh-Bilaigarh', 'Chhattisgarh', 21.583, 83.1372, FALSE),
(764, 'Niuland', 'Nagaland', 25.8467, 93.9136, FALSE),
(765, 'Shamator', 'Nagaland', 26.1609, 94.9523, FALSE),
(766, 'MAUGANJ', 'Madhya Pradesh', 24.6902, 81.9253, FALSE),
(767, 'Deeg', 'Rajasthan', 27.5104, 77.2124, FALSE),
(768, 'Didwana-Kuchaman', 'Rajasthan', 27.1837, 74.6585, FALSE),
(770, 'Khairthal-Tijara', 'Rajasthan', 27.8919, 76.7279, FALSE),
(772, 'Phalodi', 'Rajasthan', 27.1838, 72.4681, FALSE),
(774, 'Beawar', 'Rajasthan', 26.113, 74.1389, FALSE),
(775, 'Balotra', 'Rajasthan', 25.8745, 72.1295, FALSE),
(777, 'Salumbar', 'Rajasthan', 24.1776, 74.013, FALSE),
(782, 'Kotputli-Behror', 'Rajasthan', 27.6754, 76.2571, FALSE),
(784, 'Maihar', 'Madhya Pradesh', 24.2241, 80.9651, FALSE),
(785, 'Pandhurna', 'Madhya Pradesh', 21.6672, 78.6713, FALSE),
(786, 'Keyi Panyor', 'Arunachal Pradesh', 27.5048, 93.7202, FALSE),
(787, 'Bichom', 'Arunachal Pradesh', 27.3293, 92.8749, FALSE),
(788, 'Meluri', 'Nagaland', 25.6169, 94.6958, FALSE),
(789, 'Vav-Tharad', 'Gujarat', 24.3331, 71.6405, FALSE),
(790, 'Markapuram', 'Andhra Pradesh', 15.5397, 79.1473, FALSE),
(791, 'Polavaram', 'Andhra Pradesh', 17.6092, 81.6867, FALSE),
(792, 'Hansi', 'Haryana', 29.1789, 76.07, FALSE),
(793, 'Kushavati', 'Goa', 15.1595, 74.1653, FALSE),
(794, 'Outer North', 'Delhi', 28.7809, 77.0582, FALSE),
(795, 'Old Delhi', 'Delhi', 28.6609, 77.2207, FALSE),
(796, 'Central North', 'Delhi', 28.6932, 77.1401, FALSE),
(90283, 'Muzaffarabad', 'Jammu & Kashmir', 34.4168, 73.6131, FALSE),
(90298, 'Mirpur', 'Jammu & Kashmir', 33.3143, 73.8247, FALSE);

INSERT INTO vector_embeddings (id, source_table, source_id, title, content, source, status, vector, created_at) VALUES
(1, 'government_schemes', 1, 'PM-KISAN', 'Central income support scheme for eligible landholding farmer families. Provides ₹6,000 annually in three DBT installments of ₹2,000 each. Requires Aadhaar, bank account, land records and mobile number. Registration through PM-KISAN portal, CSC or Agriculture Department. Excludes institutional landholders, income taxpayers and other notified ineligible categories.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(2, 'government_schemes', 2, 'PMFBY (Pradhan Mantri Fasal Bima Yojana)', 'Crop insurance against natural calamities, pests and diseases. Covers prevented sowing, yield loss, localized calamities, mid-season adversity and post-harvest losses for notified crops. Farmer premium: 2% for Kharif, 1.5% for Rabi and 5% for commercial and horticultural crops. Requires Aadhaar, land details, bank account and crop details.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(3, 'government_schemes', 3, 'Kisan Credit Card (KCC)', 'Provides affordable institutional credit for crop cultivation, allied agriculture and working capital. Features revolving credit, flexible repayment linked to harvest and concessional interest with interest subvention for timely repayment where applicable. Requires Aadhaar, land records, bank documents and PAN where applicable.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(4, 'government_schemes', 4, 'Soil Health Card Scheme', 'Provides soil testing reports containing pH, organic carbon, nitrogen, phosphorus, potassium and micronutrients with nutrient management and fertilizer recommendations to improve soil fertility and crop productivity.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(5, 'government_schemes', 5, 'Pradhan Mantri Krishi Sinchai Yojana (PMKSY)', 'Improves irrigation coverage and water-use efficiency through Har Khet Ko Pani, Per Drop More Crop and Watershed Development. Supports micro-irrigation and water conservation.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(6, 'government_schemes', 6, 'Paramparagat Krishi Vikas Yojana (PKVY)', 'Promotes organic farming through cluster-based cultivation. Supports organic certification, farmer training, organic inputs and market linkage. Particularly beneficial for regions practicing organic agriculture.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(7, 'government_schemes', 7, 'National Mission for Sustainable Agriculture (NMSA)', 'Promotes climate-resilient agriculture through water conservation, improved soil health, resource-use efficiency and sustainable farming practices.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(8, 'government_schemes', 8, 'Sub-Mission on Agricultural Mechanization (SMAM)', 'Provides subsidies on agricultural machinery, promotes farm mechanization and supports Custom Hiring Centres, especially benefiting small and marginal farmers.
Who can apply: Individual farmers, Self Help Groups (SHGs), Farmer Producer Organizations (FPOs), cooperatives, rural entrepreneurs, and Custom Hiring Centres as per state guidelines.
Who cannot: Applicants who have already received subsidy for the same machinery within the prescribed period or do not meet state eligibility norms may be excluded.
Papers needed: Aadhaar Card, Identity Proof, Land Records, Bank Account Details, Passport Size Photograph, Mobile Number, and any state-specific documents.
How to apply: Register on the state agriculture department portal, select machinery category, upload documents, submit application, and await verification and approval.
Common mistakes: Incorrect Aadhaar details, bank account mismatch, duplicate subsidy applications, invalid land records, or incomplete document uploads.
Help: Contact the respective State Agriculture Department or District Agriculture Office.
What it gives: Financial assistance for purchase of tractors, power tillers, harvesters, seed drills, planters, sprayers, and other agricultural machinery. Support is also available for establishing Custom Hiring Centres.', 'https://agrimachinery.nic.in', 'unchecked', NULL, '2026-12-27 16:05:23'),
(9, 'government_schemes', 9, 'e-NAM (National Agriculture Market)', 'Online agricultural trading platform integrating regulated markets across India. Enables transparent price discovery, online trading, wider market access and reduced dependence on intermediaries.
Who can apply: Farmers, traders, FPOs, commission agents and buyers registered with participating mandis.
Who cannot: Users not registered with participating mandis or failing verification requirements.
Papers needed: Aadhaar Card, Mobile Number, Bank Account Details and Identity Proof.
How to apply: Register on the e-NAM portal or mobile app, complete verification, link bank account and begin trading.
Common mistakes: Incorrect Aadhaar details, invalid bank information, incomplete registration and verification failures.
Help: e-NAM Helpdesk and State Agricultural Marketing Boards.
What it gives: Provides transparent price discovery, online bidding, wider market access, electronic trading and digital payments for agricultural produce.', 'https://enam.gov.in', 'unchecked', NULL, '2026-12-27 16:05:23'),
(10, 'government_schemes', 10, 'Agriculture Infrastructure Fund (AIF)', 'Provides medium and long-term financing for warehouses, cold storage, collection centres, processing units and packing facilities. Offers interest subvention, credit guarantee support and infrastructure loans.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(11, 'government_schemes', 11, 'National Livestock Mission (NLM)', 'Supports livestock sectors including sheep, goat, poultry and piggery. Provides financial assistance, breed improvement, fodder development, entrepreneurship support and farmer training.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(12, 'government_schemes', 12, 'Dairy-related schemes', 'Government initiatives supporting dairy farming through infrastructure development, milk production enhancement, dairy entrepreneurship, cooperative strengthening, financial assistance and modern dairy facilities.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(13, 'government_schemes', 13, 'State-specific agriculture schemes', 'State government schemes supporting seed distribution, irrigation, horticulture, organic farming, livestock, farm mechanization and other region-specific agricultural assistance programmes.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(14, 'scheme_faqs', 1, 'What is e-NAM?', 'National Agriculture Market (e-NAM) is a pan-India electronic trading platform that connects agricultural markets to facilitate transparent price discovery and better market access for farmers.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(15, 'scheme_faqs', 2, 'How do I register on e-NAM?', 'Farmers can register through the e-NAM portal, mobile app, or participating mandi by providing Aadhaar details, mobile number, bank account information, and other required documents.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(16, 'scheme_faqs', 3, 'Is e-NAM free for farmers?', 'Yes. Registration and participation on e-NAM are generally free for farmers.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(17, 'scheme_faqs', 4, 'Which states are covered under e-NAM?', 'e-NAM operates through hundreds of integrated APMC mandis across multiple states and union territories in India.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(18, 'scheme_faqs', 5, 'Can I sell produce outside my state?', 'Yes. e-NAM enables inter-state and intra-state trading, allowing buyers from different regions to participate in auctions.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(19, 'scheme_faqs', 6, 'What crops can be traded on e-NAM?', 'A wide range of commodities including cereals, pulses, oilseeds, fruits, vegetables, spices, and other notified agricultural produce can be traded.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(20, 'scheme_faqs', 7, 'How are prices determined?', 'Prices are determined through transparent online bidding and auction mechanisms where buyers compete for the produce.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(21, 'scheme_faqs', 8, 'How do online bidding and auctions work?', 'Registered buyers submit bids electronically through the platform. The highest valid bid is selected according to mandi rules.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(22, 'scheme_faqs', 9, 'How do I receive payment?', 'Payments are usually transferred electronically to the farmer''s registered bank account after successful completion of the transaction.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(23, 'scheme_faqs', 10, 'Can FPOs use e-NAM?', 'Yes. Farmer Producer Organizations (FPOs) can register and trade agricultural produce through the e-NAM platform.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(24, 'scheme_faqs', 11, 'What documents are required?', 'Commonly required documents include Aadhaar Card, mobile number, bank account details, identity proof, and mandi-specific documents.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(25, 'scheme_faqs', 12, 'Is Aadhaar mandatory?', 'Aadhaar is commonly used for identity verification. Requirements may vary depending on state regulations and mandi procedures.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(26, 'scheme_faqs', 13, 'How do I check mandi prices?', 'Farmers can view real-time mandi prices, arrivals, and bidding information through the e-NAM website and mobile application.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(27, 'scheme_faqs', 14, 'Can traders register on e-NAM?', 'Yes. Licensed traders and eligible buyers can register on e-NAM subject to applicable state and mandi regulations.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(28, 'scheme_faqs', 15, 'What should I do if my registration is rejected?', 'Review the rejection reason, correct any errors in submitted information or documents, and reapply. Assistance can also be sought from the mandi or e-NAM helpdesk.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(29, 'crop_production_guides', 1, 'Growing tea', 'Tea is a perennial plantation crop grown for its tender leaves. It thrives in cool, humid climates with well-distributed rainfall and is one of the most important commercial crops in the Himalayan region.
Season: Perennial crop; planting mainly during monsoon (June–September)
Soil: Deep, well-drained acidic loamy soil rich in organic matter with pH 4.5–5.5.
Seed or plants: Vegetatively propagated saplings; approximately 12,000–14,000 plants/ha.
Planting time: June–September is ideal for new plantations.
Water: Young plants require regular irrigation during dry periods. Mature plants generally depend on rainfall but may need supplemental irrigation during prolonged dry spells.
Manure and fertiliser: Apply well-decomposed organic manure annually along with balanced NPK based on soil test recommendations. Pruning residues can be composted and reused.
Harvest: Plucking begins after bushes mature. Harvest two leaves and one bud every 7–10 days during the active growing season.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(30, 'crop_production_guides', 2, 'Growing large cardamom', 'Large Cardamom is a perennial spice crop cultivated under partial shade in hilly regions. It is valued for its aromatic capsules and is an important cash crop of Northeast India and Darjeeling hills.
Season: Perennial; monsoon planting
Soil: Well-drained forest loam rich in organic matter with pH 5.0–6.5 under partial shade.
Seed or plants: Healthy suckers or tissue-cultured plants; about 2,500–3,000 clumps/ha.
Planting time: May–July.
Water: Maintain adequate soil moisture through mulching and irrigation during dry months while avoiding waterlogging.
Manure and fertiliser: Apply 10–15 kg FYM per clump annually with balanced NPK as per soil test recommendations.
Harvest: Harvest mature capsules from September to November. Dry immediately after harvest to preserve quality.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(31, 'crop_production_guides', 3, 'Growing ginger', 'Ginger is a rhizome spice crop grown for its pungent underground stems. It prefers warm, humid climates and well-drained fertile soils.
Season: Kharif
Soil: Loose, fertile, well-drained loamy soil rich in organic matter with pH 5.5–6.5.
Seed or plants: 1,500–2,000 kg healthy seed rhizomes/ha.
Planting time: April–June.
Water: Irrigate immediately after planting and subsequently every 7–10 days depending on rainfall.
Manure and fertiliser: Apply 20–25 t/ha FYM before planting along with recommended NPK in split doses.
Harvest: Harvest after 7–9 months when leaves turn yellow and begin drying.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(32, 'crop_production_guides', 4, 'Growing turmeric', 'Turmeric is a tropical spice crop cultivated for its underground rhizomes. It is widely used as a spice, natural coloring agent, and medicinal plant.
Season: Kharif
Soil: Well-drained sandy loam or loamy soil rich in organic matter with pH 5.5–7.0.
Seed or plants: 2,000–2,500 kg seed rhizomes/ha.
Planting time: April–June.
Water: Maintain consistent soil moisture throughout crop growth without waterlogging.
Manure and fertiliser: Apply 20–25 t/ha FYM before planting and recommended NPK in split applications.
Harvest: Harvest after 8–9 months when foliage completely dries.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(33, 'crop_production_guides', 5, 'Growing french bean', 'French Bean is a nutritious legume vegetable grown for its tender green pods. It performs well in cool to moderate climates and improves soil fertility through nitrogen fixation.
Season: Spring, Kharif and Autumn depending on region
Soil: Well-drained fertile loamy soil with pH 5.5–6.8.
Seed or plants: Bush: 60–80 kg/ha; Pole: 25–30 kg/ha.
Planting time: February–March, June–July and September–October depending on season.
Water: Provide light irrigation after sowing and every 7–10 days during flowering and pod development.
Manure and fertiliser: Apply 15–20 t/ha FYM before sowing with balanced NPK according to soil test.
Harvest: Harvest tender pods 50–75 days after sowing. Pick every 2–3 days for continuous production.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(34, 'crop_production_guides', 6, 'Growing potato', 'Potato is a tuber crop grown for its edible underground tubers. It prefers cool weather and fertile, well-drained soils.
Season: Rabi
Soil: Well-drained sandy loam with pH 5.5–6.5.
Seed or plants: 2,500–3,000 kg certified seed tubers/ha.
Planting time: October–November in plains; February–March in hills.
Water: Irrigate after planting and every 7–10 days. Avoid waterlogging.
Manure and fertiliser: Apply FYM before planting with recommended NPK in split doses.
Harvest: Harvest 90–120 days after planting when vines dry and tubers mature.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(35, 'crop_production_guides', 7, 'Growing maize', 'Maize is a cereal crop cultivated for grain, fodder, and industrial uses. It adapts well to diverse climatic conditions and has high yield potential.
Season: Kharif, Rabi and Spring
Soil: Fertile, well-drained loamy soil with pH 5.5–7.5.
Seed or plants: 18–25 kg seed/ha.
Planting time: June–July, October–November or January–February depending on season.
Water: Critical irrigation at knee-high, tasseling and grain-filling stages.
Manure and fertiliser: Apply FYM before sowing and recommended NPK in split applications.
Harvest: Harvest when cobs mature and grains become hard with proper moisture content.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(36, 'crop_production_guides', 8, 'Growing rice', 'Rice is the principal staple cereal crop requiring abundant water during most of its growth period. It is widely cultivated in irrigated and rainfed ecosystems.
Season: Kharif
Soil: Clay loam to loamy soil with good water-holding capacity.
Seed or plants: 20–40 kg seed/ha for transplanted rice.
Planting time: Nursery in May–June; transplanting in June–July.
Water: Maintain shallow standing water during vegetative growth and drain before harvest.
Manure and fertiliser: Apply recommended NPK based on soil test with split nitrogen application.
Harvest: Harvest when 80–85% of grains turn golden yellow.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(37, 'crop_production_guides', 9, 'Growing orange', 'Orange is a perennial citrus fruit crop valued for its nutritious and flavorful fruits. It grows best in subtropical climates with well-drained soils.
Season: Perennial; planting during monsoon or spring
Soil: Well-drained sandy loam with pH 5.5–7.0.
Seed or plants: Healthy grafted saplings planted at approximately 6 × 6 m spacing.
Planting time: July–August or February–March.
Water: Young trees require regular irrigation. Mature trees need irrigation during prolonged dry periods.
Manure and fertiliser: Apply FYM annually along with balanced NPK according to tree age and soil test.
Harvest: Harvest mature fruits when they develop full colour and optimum sweetness.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(38, 'crop_production_guides', 10, 'Growing cabbage', 'Cabbage is a leafy vegetable grown for its compact heads. It performs best in cool climates and fertile soils with consistent moisture.
Season: Rabi/Winter
Soil: Fertile well-drained loamy soil with pH 6.0–6.8.
Seed or plants: 400–500 g seed/ha for nursery.
Planting time: Nursery: August–October; transplant after 30–40 days.
Water: Irrigate every 7–10 days while preventing waterlogging.
Manure and fertiliser: Apply FYM before transplanting and balanced NPK in split doses.
Harvest: Harvest when heads are compact, firm and fully developed.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(39, 'crop_production_guides', 11, 'Growing cauliflower', 'Cauliflower is a cool-season vegetable cultivated for its edible white curd. It requires fertile soil and uniform moisture for high-quality production.
Season: Rabi/Winter
Soil: Well-drained fertile loam with pH 6.0–7.0.
Seed or plants: 500–700 g seed/ha.
Planting time: Nursery: May–September depending on variety.
Water: Maintain uniform soil moisture throughout growth.
Manure and fertiliser: Apply FYM before planting with balanced NPK according to soil test.
Harvest: Harvest when curds are compact, white and before flower buds loosen.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(40, 'crop_production_guides', 12, 'Growing tomato', 'Tomato is a widely cultivated vegetable crop grown for its edible fruits. It is an important source of vitamins and is used fresh as well as in processed products.
Season: Kharif, Rabi and Summer
Soil: Well-drained fertile loamy soil rich in organic matter with pH 6.0–7.0.
Seed or plants: 250–350 g seed/ha for nursery.
Planting time: June–July, October–November or January–February depending on region.
Water: Irrigate every 5–7 days, especially during flowering and fruit development.
Manure and fertiliser: Apply 20–25 t/ha FYM before planting with recommended NPK in split doses. Stake plants where necessary.
Harvest: Harvest fruits at mature green, breaker or fully ripe stage depending on market demand.', 'Ask Kisan AI', 'unchecked', NULL, '2026-12-27 16:05:23'),
(41, 'crop_advisory', 1, 'Tea: Before land preparation', 'Select high-quality, disease-free tea planting material from certified nurseries. Prepare the field with proper drainage before planting.', 'Tea Board of India', 'unchecked', NULL, '2026-12-27 16:05:23'),
(42, 'crop_advisory', 2, 'Tea: At planting stage', 'Maintain recommended spacing and plant during periods of adequate soil moisture to ensure good establishment.', 'Tea Board of India', 'unchecked', NULL, '2026-12-27 16:05:23'),
(43, 'crop_advisory', 3, 'Tea: Heavy rainfall forecast', 'Clean drainage channels immediately to prevent waterlogging and reduce root diseases.', 'IMD / Tea Board of India', 'unchecked', NULL, '2026-12-27 16:05:23'),
(44, 'crop_advisory', 4, 'Tea: Extended dry spell', 'Provide light irrigation to young tea bushes and apply mulch to conserve soil moisture.', 'Tea Board of India', 'unchecked', NULL, '2026-12-27 16:05:23'),
(45, 'crop_advisory', 5, 'Tea: Tea mosquito bug observed', 'Monitor affected bushes regularly and adopt integrated pest management practices. Remove severely affected shoots.', 'ICAR', 'unchecked', NULL, '2026-12-27 16:05:23'),
(46, 'crop_advisory', 6, 'Tea: Blister blight symptoms detected', 'Remove infected leaves and maintain field sanitation. Follow recommended fungicidal or organic control measures where appropriate.', 'ICAR', 'unchecked', NULL, '2026-12-27 16:05:23'),
(47, 'crop_advisory', 7, 'Tea: Routine nutrient management', 'Apply well-decomposed compost or recommended nutrients based on soil test results to maintain healthy bush growth.', 'ICAR', 'unchecked', NULL, '2026-12-27 16:05:23'),
(48, 'crop_advisory', 8, 'Tea: Harvest stage reached', 'Pluck only two leaves and one bud at regular intervals to maintain premium tea quality.', 'Tea Board of India', 'unchecked', NULL, '2026-12-27 16:05:23'),
(49, 'crop_advisory', 9, 'Tea: Immediately after harvest', 'Store harvested green leaves in a cool, shaded, well-ventilated place and transport promptly for processing.', 'Tea Board of India', 'unchecked', NULL, '2026-12-27 16:05:23'),
(50, 'crop_advisory', 10, 'Tea: General crop maintenance', 'Regularly prune bushes, remove weeds, monitor pests and diseases, and maintain field hygiene throughout the year.', 'Tea Board of India', 'unchecked', NULL, '2026-12-27 16:05:23'),
(51, 'crop_advisory', 11, 'Large cardamom: Before establishing a large cardamom plantation', 'Select well-drained forest-loamy soil on gentle to medium slopes. Avoid waterlogged sites and maintain suitable partial shade; around 50% shade is recommended in the Sikkim cultivation guidance. Use contour-based layout where appropriate to reduce erosion on slopes.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(52, 'crop_advisory', 12, 'Large cardamom: Selecting planting material for a new plantation or gap filling', 'Use healthy, disease-free planting material. Avoid collecting planting material from gardens showing Chirkey, Furkey or other disease symptoms. Inspect mother clumps carefully before selecting planting material.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(53, 'crop_advisory', 13, 'Large cardamom: Planting during the suitable establishment period', 'Plant large cardamom mainly during May to July, with June to July being the preferred period in the Sikkim cultivation guidance when soil moisture is suitable. Use mature tillers with appropriate vegetative buds as planting material.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(54, 'crop_advisory', 14, 'Large cardamom: Dry periods or inadequate soil moisture', 'Maintain adequate soil moisture during dry periods while preventing waterlogging. Ensure drainage channels remain functional, particularly on sloping land, because excess water is unsuitable for large cardamom.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(55, 'crop_advisory', 15, 'Large cardamom: Weed growth in the plantation', 'Carry out regular weeding to reduce competition and maintain field sanitation. ICAR recommends regular weeding in June and again in August for large cardamom fields. Avoid leaving excessive old plant debris and weeds in the plantation.', 'ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(56, 'crop_advisory', 16, 'Large cardamom: Pale green or yellow longitudinal mosaic streaks appearing on young leaves', 'Inspect plants regularly for Chirkey symptoms. Do not use infected planting material. Remove and destroy severely affected plants to reduce disease spread, maintain field sanitation, and sterilize tools before working in healthy areas.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(57, 'crop_advisory', 17, 'Large cardamom: Stunted shoots, small pale-green curled leaves and poor flowering', 'Inspect the plantation for Furkey symptoms. Remove and destroy infected plants, avoid collecting planting material from affected gardens, maintain field sanitation, and sterilize tools to reduce mechanical transmission. Do not use infected plants for propagation.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(58, 'crop_advisory', 18, 'Large cardamom: Water-soaked leaf lesions that enlarge and develop into brown or black blighted areas', 'Inspect leaves and pseudostems regularly. Avoid collecting planting material from infected gardens, remove diseased plant material and field debris, maintain field sanitation, and use healthy planting material. The Sikkim Agriculture Department recommends biological management measures including Trichoderma harzianum and Pseudomonas fluorescens.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(59, 'crop_advisory', 19, 'Large cardamom: Insect pest activity is observed in the plantation', 'Inspect plants regularly for insect pests and manage them using integrated pest management practices. ICAR recommends neem oil at 1500 ppm at 3 ml per litre of water at 20-day intervals, with a minimum of four applications, as part of its 2025 large-cardamom advisory.', 'ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(60, 'crop_advisory', 20, 'Large cardamom: Large cardamom capsules are ready for harvest and curing', 'Harvest mature capsules carefully and dry them promptly after harvest. Use improved curing methods where available to preserve colour and aroma. After drying, remove tails, grade the capsules and store them in moisture-proof containers. Dried cardamom should have moisture content of not more than 10% for better shelf life.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(61, 'crop_advisory', 21, 'Ginger: Before planting ginger in the field', 'Prepare raised beds across the slope where appropriate and provide adequate drainage to prevent water stagnation. Ginger is particularly vulnerable to rhizome and soft rot under poorly drained conditions. Use well-decomposed organic manure during land preparation.', 'ICAR Kharif Agro-Advisories 2025; Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(62, 'crop_advisory', 22, 'Ginger: Selecting seed rhizomes before planting', 'Select healthy, disease-free seed rhizomes from reliable planting material. Avoid rhizomes showing rot, discoloration, injury or other disease symptoms. Healthy rhizomes should have viable buds suitable for establishment.', 'ICAR Kharif Agro-Advisories 2025; Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(63, 'crop_advisory', 23, 'Ginger: Before planting healthy ginger rhizomes', 'Treat seed rhizomes before planting using an appropriate biological treatment such as Pseudomonas fluorescens or Trichoderma-based treatment according to locally recommended practice. Allow treated rhizomes to drain and dry appropriately before planting.', 'ICAR Kharif Agro-Advisories 2025; Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(64, 'crop_advisory', 24, 'Ginger: During ginger planting', 'Plant healthy rhizomes in shallow pits on prepared raised beds with viable buds facing upward. Maintain adequate spacing between plants and rows to allow proper development, aeration and intercultural operations. Ginger is commonly planted from late winter to spring in Sikkim conditions.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(65, 'crop_advisory', 25, 'Ginger: After planting and during periods of changing soil moisture', 'Mulch ginger beds with suitable organic plant material after planting to conserve soil moisture, suppress weeds, reduce soil erosion and moderate soil temperature. Maintain adequate moisture but prevent prolonged water stagnation.', 'ICAR Kharif Agro-Advisories 2025; Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(66, 'crop_advisory', 26, 'Ginger: Weed growth during crop development', 'Carry out timely hand weeding according to weed pressure. Earth up exposed rhizomes after weeding where necessary and maintain sufficient mulch. Good field sanitation also reduces places where pests and diseases can persist.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(67, 'crop_advisory', 27, 'Ginger: Lower leaves begin yellowing and pseudostems become soft or can be pulled out easily', 'Inspect ginger fields frequently during wet periods for soft rot symptoms. Improve drainage immediately and prevent water stagnation. Uproot and safely dispose of infected plants and avoid spreading contaminated soil or planting material. Biological treatments such as Trichoderma and Pseudomonas may be used according to local recommendations.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(68, 'crop_advisory', 28, 'Ginger: Yellowing, wilting and progressive drying of ginger plants or water-soaked rhizome symptoms', 'Remove affected plants promptly and maintain strict field sanitation. Use only disease-free planting material, avoid moving contaminated soil or water between healthy and affected areas, and practise crop rotation with suitable non-host crops. Good drainage and preventive disease management are important.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(69, 'crop_advisory', 29, 'Ginger: Central shoots show boring damage, yellowing or drying', 'Inspect plants regularly for shoot-borer damage. Remove and destroy severely affected shoots and maintain field sanitation. Neem-based or biological pest-management measures may be used as part of an integrated pest-management approach when infestation is detected.', 'Agriculture Department, Government of Sikkim; ICAR', 'unchecked', NULL, '2026-12-27 16:05:23'),
(70, 'crop_advisory', 30, 'Ginger: Ginger plants have reached harvest maturity', 'Harvest ginger when the crop has reached the appropriate maturity for its intended use. Handle rhizomes carefully to avoid injuries, separate damaged or diseased rhizomes, and store only healthy, fully developed rhizomes under suitable conditions. Healthy, injury-free planting material should be selected for the next crop.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(71, 'crop_advisory', 31, 'Turmeric: Before planting turmeric', 'Prepare well-drained raised or furrowed beds before planting. Ensure free movement of rainwater through drainage channels and avoid planting turmeric in fields where water stagnates. Thorough land preparation and good drainage help reduce rhizome-rot risk.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(72, 'crop_advisory', 32, 'Turmeric: Selecting turmeric seed rhizomes', 'Select healthy, disease-free mother rhizomes or finger rhizomes for planting. Do not use rhizomes showing rot, discoloration, injury or other disease symptoms. Disease-free planting material is important for preventing seed-borne disease.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(73, 'crop_advisory', 33, 'Turmeric: Before planting seed rhizomes', 'Treat seed rhizomes before planting using an appropriate locally recommended treatment. The Sikkim Agriculture Department recommends Bordeaux mixture treatment for rhizome-rot prevention, while Trichoderma-based rhizome treatment is recommended for leaf-blight management.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(74, 'crop_advisory', 34, 'Turmeric: During turmeric planting', 'Plant healthy whole or split rhizomes on prepared raised beds with the buds facing upward. Maintain approximately 45–60 cm between rows and 15–20 cm between plants under the Sikkim cultivation guidance. Cover planted rhizomes properly with soil and organic material.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(75, 'crop_advisory', 35, 'Turmeric: After planting and during crop growth', 'Mulch turmeric beds with suitable organic material soon after planting to conserve soil moisture, suppress weeds and reduce soil erosion. Maintain adequate moisture while ensuring excess rainwater drains away quickly.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(76, 'crop_advisory', 36, 'Turmeric: Weed growth or excessive plant debris in the turmeric field', 'Keep the field clean through timely weeding and removal of diseased plant material. Maintain mulch after weeding where appropriate. Good field sanitation reduces sources of disease and competition for crop resources.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(77, 'crop_advisory', 37, 'Turmeric: Lower leaves yellow and rhizomes show brown, water-soaked or rotting tissue', 'Inspect turmeric regularly during wet conditions. Remove infected clumps from the field and improve drainage immediately. Avoid using infected rhizomes as planting material. Crop rotation and appropriate soil or rhizome treatment should be used as part of disease management.', 'Agriculture Department, Government of Sikkim; ICAR Kharif Agro-Advisories 2025', 'unchecked', NULL, '2026-12-27 16:05:23'),
(78, 'crop_advisory', 38, 'Turmeric: Water-soaked spots and progressive blighting appear on turmeric leaves', 'Inspect leaves regularly, particularly under moist conditions. Remove severely affected plant material, maintain field sanitation and use disease-free planting material. Biological treatments such as Trichoderma may be incorporated into disease-management practices according to local recommendations.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(79, 'crop_advisory', 39, 'Turmeric: Brown spots or blotches appear on turmeric leaves during humid weather', 'Monitor the crop for leaf spot and leaf blotch, particularly during August to November. Maintain field sanitation, avoid excessive shading and use crop rotation where appropriate. Disease-management sprays should only be used according to locally approved recommendations and label directions.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(80, 'crop_advisory', 40, 'Turmeric: Turmeric crop has reached harvest maturity', 'Turmeric is generally ready for harvesting about 9–11 months after planting, depending on variety. Harvest mature rhizomes carefully, wash and clean them properly, and separate damaged or diseased rhizomes. For dry turmeric, properly dry the cleaned rhizomes before storage or processing.', 'Agriculture Department, Government of Sikkim', 'unchecked', NULL, '2026-12-27 16:05:23'),
(81, 'crop_advisory', 41, 'French bean: Before planting French bean', 'Prepare loose, fertile and well-drained soil before planting. Ensure that excess rainwater can drain freely from the field, particularly in the hilly areas of Darjeeling. Avoid planting French bean in locations where water stagnates.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(82, 'crop_advisory', 42, 'French bean: Selecting French bean seed', 'Select clean, healthy and disease-free French bean seeds for planting. Avoid seeds that are shrivelled, damaged, discoloured or affected by visible disease symptoms. Good quality seed supports uniform germination and healthy crop establishment.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(83, 'crop_advisory', 43, 'French bean: Before planting French bean seed', 'Use an appropriate locally recommended seed treatment before planting to reduce the risk of seed-borne and soil-borne diseases. Biological seed treatments may be preferred where suitable under local cultivation practices.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(84, 'crop_advisory', 44, 'French bean: During French bean planting', 'Sow French bean in well-prepared soil with adequate spacing between plants and rows to allow proper air circulation and field operations. Avoid very dense planting because excessive humidity within the crop canopy can encourage disease development.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(85, 'crop_advisory', 45, 'French bean: After planting and during French bean crop growth', 'Maintain adequate and uniform soil moisture during germination, flowering and pod formation. Avoid excessive irrigation and water stagnation, especially during periods of heavy rainfall. Provide drainage channels where necessary.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(86, 'crop_advisory', 46, 'French bean: Weed growth or diseased plant material in the French bean field', 'Remove weeds regularly and maintain good field sanitation. Remove severely diseased or dead plant material from the field rather than allowing it to remain around healthy plants. Proper sanitation reduces pest and disease pressure.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(87, 'crop_advisory', 47, 'French bean: Clusters of small insects appear on young French bean shoots, leaves or tender plant parts', 'Inspect young shoots and leaves regularly for aphids. Remove heavily infested plant parts where practical and encourage beneficial insects. If infestation becomes severe, use only locally approved pest-management measures according to recommended directions.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(88, 'crop_advisory', 48, 'French bean: Young French bean plants show wilting, yellowing or damage around the stem', 'Inspect young plants regularly for symptoms of bean fly attack. Remove and destroy severely affected plants where appropriate and maintain field sanitation. Early detection and removal of affected plants can help reduce pest spread.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(89, 'crop_advisory', 49, 'French bean: French bean plants wilt and roots show brown or rotting tissue, particularly after prolonged wet conditions', 'Improve field drainage immediately and prevent water stagnation. Remove severely affected plants and avoid using seed from diseased crops. Use healthy planting material and appropriate locally recommended disease-management practices to reduce root-rot risk.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(90, 'crop_advisory', 50, 'French bean: French bean pods have reached marketable tenderness', 'Harvest French bean pods while they are young, tender and suitable for consumption. Regular harvesting prevents pods from becoming fibrous and encourages continued production. Handle harvested pods carefully to avoid bruising and quality loss.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(91, 'crop_advisory', 51, 'Potato: Before planting potato', 'Prepare loose, friable and well-drained soil before planting. Ensure excess rainwater can drain freely, particularly on sloping land in Darjeeling. Avoid planting potato in fields where water stagnates.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(92, 'crop_advisory', 52, 'Potato: Selecting potato seed tubers', 'Select healthy, disease-free and properly developed seed tubers from a reliable source. Avoid tubers showing rot, cuts, excessive sprouting, discoloration or other disease symptoms. Healthy planting material is important for uniform crop establishment.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(93, 'crop_advisory', 53, 'Potato: Before planting potato seed tubers', 'Use healthy seed tubers and follow locally recommended seed treatment practices where required. Allow cut seed pieces to heal properly before planting and avoid planting damaged or rotting tubers.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(94, 'crop_advisory', 54, 'Potato: During potato planting', 'Plant healthy seed tubers at suitable depth and spacing in well-prepared soil. Maintain adequate spacing between rows and plants to allow proper tuber development, earthing-up and field operations. Avoid planting too deeply in heavy or poorly drained soil.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(95, 'crop_advisory', 55, 'Potato: Potato crop is experiencing dry soil or prolonged wet conditions', 'Maintain adequate soil moisture during crop establishment, tuber initiation and tuber development. Avoid excessive irrigation and water stagnation because prolonged wetness can increase the risk of tuber and root diseases.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(96, 'crop_advisory', 56, 'Potato: Weed growth or exposed potato tubers observed', 'Keep the field free from excessive weeds and carry out timely earthing-up. Maintain sufficient soil cover over developing tubers to protect them from sunlight, greening and physical damage.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(97, 'crop_advisory', 57, 'Potato: Dark water-soaked lesions appear on potato leaves during cool and humid weather', 'Inspect potato plants regularly during cool, humid and wet weather for signs of late blight. Remove severely affected plant material where practical and improve field aeration and drainage. If disease pressure becomes high, follow locally approved fungicide recommendations and label directions.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(98, 'crop_advisory', 58, 'Potato: Brown circular spots with concentric rings appear on older potato leaves', 'Monitor older leaves for early blight symptoms and maintain good field sanitation. Avoid prolonged leaf wetness and remove severely affected plant material where appropriate. Use locally approved disease-management measures when necessary.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(99, 'crop_advisory', 59, 'Potato: Potato tubers show rotting, lesions or damage before harvest', 'Maintain proper drainage and avoid harvesting or handling tubers under excessively wet conditions. Remove damaged or diseased tubers and do not store infected potatoes with healthy produce. Handle tubers carefully to prevent wounds that can lead to storage rot.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(100, 'crop_advisory', 60, 'Potato: Potato crop has reached harvest maturity', 'Harvest potato when the crop has reached maturity and the foliage has naturally senesced or according to the recommended production schedule. Avoid unnecessary injury to tubers during digging. Dry and grade harvested tubers properly, remove damaged or diseased tubers and store healthy potatoes in a cool, dry and well-ventilated location.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(101, 'crop_advisory', 61, 'Maize: Before planting maize', 'Prepare a loose, fertile and well-drained seedbed before planting. On sloping land, follow suitable soil and water conservation practices to reduce erosion and retain soil moisture. Avoid fields where water stagnates.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(102, 'crop_advisory', 62, 'Maize: Selecting maize seed', 'Use clean, healthy and good-quality maize seed from a reliable source. Avoid damaged, discoloured or visibly diseased seed. Good quality seed supports uniform germination and healthy crop establishment.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(103, 'crop_advisory', 63, 'Maize: Before planting maize seed', 'Treat maize seed using an appropriate locally recommended seed treatment to reduce seed-borne and soil-borne disease risks. Biological seed treatments may be used where suitable and locally recommended.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(104, 'crop_advisory', 64, 'Maize: During maize planting', 'Sow maize at suitable depth and maintain adequate spacing between rows and plants. Proper spacing allows good sunlight penetration, air circulation and root development while reducing excessive competition between plants.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(105, 'crop_advisory', 65, 'Maize: Maize crop is exposed to dry soil or excessive rainfall', 'Maintain adequate soil moisture during germination, vegetative growth, flowering and grain formation. Avoid prolonged waterlogging and provide drainage during heavy rainfall. Protect soil moisture through suitable mulching and conservation practices where appropriate.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(106, 'crop_advisory', 66, 'Maize: Heavy weed growth appears in the maize field', 'Control weeds during the early growth stages of maize because weeds compete strongly for moisture, nutrients and sunlight. Carry out timely hand weeding or other locally suitable weed-management practices while avoiding damage to maize roots.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(107, 'crop_advisory', 67, 'Maize: Window-like leaf damage, ragged feeding or caterpillars observed inside the maize whorl', 'Inspect maize plants regularly, particularly the whorl, for fall armyworm damage. Collect and destroy larvae where practical and maintain field monitoring. If infestation becomes severe, use only locally approved management measures according to recommended directions.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(108, 'crop_advisory', 68, 'Maize: Dead hearts, stem tunnelling or broken maize plants observed', 'Inspect plants for stem-borer symptoms such as dead hearts, bore holes and frass. Remove severely affected plants where practical and maintain field sanitation. Follow locally recommended integrated pest-management practices when infestation is significant.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(109, 'crop_advisory', 69, 'Maize: Brown, grey or elongated lesions appear on maize leaves under humid conditions', 'Monitor maize leaves regularly for disease symptoms, especially during prolonged humid or wet weather. Maintain adequate plant spacing and field sanitation and remove severely affected plant material where appropriate. Use locally approved disease-management measures when necessary.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(110, 'crop_advisory', 70, 'Maize: Maize crop has reached harvest maturity', 'Harvest maize when the cobs and grains have reached appropriate maturity. Dry the harvested cobs or grain properly before storage, remove damaged or diseased material and protect stored grain from excess moisture, insects and rodents.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(111, 'crop_advisory', 71, 'Rice: Before raising rice nursery', 'Select a fertile, well-drained nursery area with reliable access to water. Prepare a fine seedbed and ensure excess water can be drained after heavy rainfall. Use healthy seed to establish a vigorous nursery.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(112, 'crop_advisory', 72, 'Rice: Selecting rice seed', 'Use clean, healthy and good-quality rice seed from a reliable source. Avoid seed that is damaged, discoloured or affected by visible disease symptoms. Good seed quality improves germination and uniform crop establishment.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(113, 'crop_advisory', 73, 'Rice: Before sowing rice seed', 'Treat rice seed using an appropriate locally recommended seed treatment to reduce seed-borne disease and improve crop establishment. Biological treatments may be used where suitable under local cultivation practices.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(114, 'crop_advisory', 74, 'Rice: Rice seedlings are ready for transplanting', 'Transplant healthy, vigorous seedlings into properly prepared soil. Maintain suitable spacing and avoid excessively deep planting. Timely transplanting and proper spacing support good tillering and reduce unnecessary competition between plants.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(115, 'crop_advisory', 75, 'Rice: Rice field has excessive standing water or insufficient moisture', 'Maintain appropriate soil moisture according to crop stage and local field conditions. Avoid unnecessary prolonged standing water and drain excess rainwater promptly, particularly in areas affected by heavy monsoon rainfall.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(116, 'crop_advisory', 76, 'Rice: Heavy weed growth appears in the rice field', 'Control weeds during the early crop-growth period because they compete with rice for nutrients, moisture and sunlight. Use timely hand weeding or other locally suitable weed-management practices while avoiding damage to rice seedlings.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(117, 'crop_advisory', 77, 'Rice: Dead hearts or white ears appear in rice plants', 'Inspect rice plants regularly for stem-borer symptoms such as dead hearts during vegetative growth and white ears near heading. Remove severely affected plant material where practical and follow locally recommended integrated pest-management practices when infestation becomes significant.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(118, 'crop_advisory', 78, 'Rice: Spindle-shaped brown or grey lesions appear on rice leaves', 'Monitor rice plants for blast symptoms, particularly during humid and cool conditions. Maintain proper field management and avoid excessive nitrogen application. Remove severely affected material where practical and use locally approved disease-management measures when necessary.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(119, 'crop_advisory', 79, 'Rice: Rice plants show yellowing, wilting or hopper burn near the base', 'Inspect the lower portions of rice plants for planthoppers, particularly where the crop canopy is dense. Avoid unnecessary insecticide use that can destroy beneficial insects. Maintain balanced crop nutrition and follow locally recommended integrated pest-management measures if infestation is confirmed.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(120, 'crop_advisory', 80, 'Rice: Rice crop has reached harvest maturity', 'Harvest rice when grains have reached appropriate maturity and most panicles have changed colour. Avoid unnecessary delay after maturity. Dry harvested grain properly before storage and remove damaged, diseased or contaminated grain to maintain quality.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(121, 'crop_advisory', 81, 'Orange: Before establishing an orange orchard', 'Select a well-drained site with good sunlight and adequate air circulation. Avoid poorly drained locations where water stagnates. On sloping land, maintain suitable soil and water conservation measures to reduce erosion while allowing excess rainwater to drain safely.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(122, 'crop_advisory', 82, 'Orange: Selecting orange planting material', 'Use healthy, vigorous and disease-free grafted or nursery plants from a reliable source. Avoid plants showing yellowing, root damage, abnormal growth or visible pest and disease symptoms. Healthy planting material is essential for establishing a productive orchard.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(123, 'crop_advisory', 83, 'Orange: During orange orchard planting', 'Plant healthy orange trees in properly prepared pits with adequate spacing for the selected variety and local growing conditions. Maintain sufficient space for sunlight penetration, air circulation, root development and future orchard operations.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(124, 'crop_advisory', 84, 'Orange: Orange trees experience dry soil or excessive rainfall', 'Maintain adequate soil moisture, particularly during flowering, fruit development and prolonged dry periods. Use suitable organic mulch around the tree basin while keeping mulch away from direct contact with the trunk. Ensure excess monsoon rain drains away quickly.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(125, 'crop_advisory', 85, 'Orange: Orange trees show weak growth or poor fruit development', 'Maintain soil fertility through well-decomposed organic manure or compost and balanced nutrient management based on soil and plant requirements. Avoid excessive fertilizer application. Regular addition of organic matter can improve soil structure and moisture retention.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(126, 'crop_advisory', 86, 'Orange: Young orange shoots show curling, distortion or clusters of small sap-sucking insects', 'Inspect new flushes regularly for citrus psylla and other sap-sucking pests. Remove badly affected shoots where practical and encourage beneficial insects. If infestation becomes significant, use only locally approved pest-management measures according to recommended directions.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(127, 'crop_advisory', 87, 'Orange: Silvery winding mines or distorted young leaves appear on new orange flush', 'Monitor young leaves during periods of active flushing for citrus leaf miner damage. Avoid unnecessary insecticide applications that may harm beneficial organisms. Maintain healthy new growth and follow locally recommended integrated pest-management practices when infestation is severe.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(128, 'crop_advisory', 88, 'Orange: Raised brown lesions or abnormal spots appear on orange leaves, shoots or fruits', 'Inspect the orchard regularly for citrus canker and other leaf diseases, particularly during humid and rainy conditions. Remove severely affected plant material, maintain orchard sanitation and avoid unnecessary injury to trees. Use locally approved disease-management measures when required.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(129, 'crop_advisory', 89, 'Orange: Premature fruit drop or diseased fruits are observed', 'Inspect trees regularly during fruit development and remove fallen, damaged or diseased fruits from the orchard. Maintain balanced moisture and nutrition and avoid waterlogging. Investigate persistent fruit drop for pest, disease, nutrient or environmental causes before applying corrective measures.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(130, 'crop_advisory', 90, 'Orange: Orange fruits have reached appropriate maturity', 'Harvest mature fruits carefully without damaging the rind, branches or fruiting shoots. Avoid pulling fruits forcefully from the tree. Sort harvested fruits and remove damaged or diseased produce before packing, transport or storage.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(131, 'crop_advisory', 91, 'Cabbage: Before raising cabbage nursery', 'Prepare a fertile, loose and well-drained nursery bed. Choose a site with good sunlight and avoid areas where water stagnates. Use clean soil and healthy planting material to establish vigorous seedlings.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(132, 'crop_advisory', 92, 'Cabbage: Selecting cabbage seed', 'Use clean, healthy and good-quality cabbage seed from a reliable source. Avoid damaged, discoloured or visibly diseased seed. Healthy seed supports uniform germination and reduces the risk of seed-borne problems.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(133, 'crop_advisory', 93, 'Cabbage: Cabbage seedlings are developing in the nursery', 'Maintain adequate moisture without waterlogging and provide sufficient sunlight and ventilation. Remove weak or diseased seedlings and avoid excessive crowding. Harden healthy seedlings gradually before transplanting them to the main field.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(134, 'crop_advisory', 94, 'Cabbage: Cabbage seedlings are ready for transplanting', 'Transplant healthy, vigorous seedlings into well-prepared soil at suitable spacing for the selected variety. Avoid excessively deep planting and provide adequate space for head development and air circulation.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(135, 'crop_advisory', 95, 'Cabbage: Cabbage crop experiences dry soil or excessive rainfall', 'Maintain uniform soil moisture during vegetative growth and head formation. Avoid prolonged waterlogging and drain excess rainwater promptly. Apply well-decomposed organic manure or compost and maintain balanced nutrition according to soil and crop requirements.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(136, 'crop_advisory', 96, 'Cabbage: Heavy weed growth appears around cabbage plants', 'Keep the cabbage field free from excessive weeds, particularly during early crop growth. Carry out timely hand weeding or other locally suitable weed-management practices while avoiding damage to cabbage roots.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(137, 'crop_advisory', 97, 'Cabbage: Cabbage leaves show holes, windowing or caterpillars are observed', 'Inspect leaves regularly for diamondback moth, cabbage caterpillars and other defoliating pests. Collect and destroy caterpillars or heavily infested leaves where practical and encourage natural enemies. Use locally approved pest-management measures only when infestation becomes significant.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(138, 'crop_advisory', 98, 'Cabbage: Clusters of small insects appear on young cabbage leaves or growing points', 'Monitor cabbage plants regularly for aphids, particularly on tender leaves and growing points. Remove heavily infested plant parts where practical and conserve beneficial insects. If infestation becomes severe, follow locally recommended integrated pest-management practices.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(139, 'crop_advisory', 99, 'Cabbage: Yellowing, V-shaped leaf lesions or dark veins appear on cabbage leaves', 'Inspect cabbage plants for symptoms of black rot and other bacterial or fungal diseases, particularly under warm and humid conditions. Remove severely affected plants, maintain field sanitation and avoid overhead irrigation where possible. Use disease-free seed and locally approved disease-management measures.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(140, 'crop_advisory', 100, 'Cabbage: Cabbage heads have reached harvest maturity', 'Harvest cabbage when heads are firm and have reached the desired market size. Cut heads carefully with a clean tool while retaining suitable outer leaves for protection. Remove damaged or diseased heads and keep harvested produce shaded and cool to reduce quality loss.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(141, 'crop_advisory', 101, 'Cauliflower: Before raising cauliflower nursery', 'Prepare a fertile, loose and well-drained nursery bed in a location with good sunlight. Avoid areas where water stagnates. Use clean soil and healthy seed to establish vigorous seedlings.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(142, 'crop_advisory', 102, 'Cauliflower: Selecting cauliflower seed', 'Use clean, healthy and good-quality cauliflower seed from a reliable source. Avoid damaged, discoloured or visibly diseased seed. Good-quality seed supports uniform germination and healthy crop establishment.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(143, 'crop_advisory', 103, 'Cauliflower: Cauliflower seedlings are developing in the nursery', 'Maintain adequate moisture without waterlogging and provide good sunlight and ventilation. Remove weak or diseased seedlings and avoid excessive crowding. Harden healthy seedlings before transplanting them to the main field.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(144, 'crop_advisory', 104, 'Cauliflower: Cauliflower seedlings are ready for transplanting', 'Transplant healthy, vigorous seedlings into well-prepared soil at spacing suitable for the variety. Avoid excessively deep planting and provide adequate space for curd development and air circulation.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(145, 'crop_advisory', 105, 'Cauliflower: Cauliflower crop experiences dry soil or excessive rainfall', 'Maintain uniform soil moisture during vegetative growth and curd formation. Avoid prolonged waterlogging and drain excess rainwater promptly. Use well-decomposed organic manure or compost and maintain balanced nutrition according to soil and crop requirements.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(146, 'crop_advisory', 106, 'Cauliflower: Heavy weed growth appears around cauliflower plants', 'Keep the cauliflower field free from excessive weeds, particularly during early crop growth. Carry out timely hand weeding or other locally suitable practices while avoiding damage to shallow cauliflower roots.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(147, 'crop_advisory', 107, 'Cauliflower: Cauliflower leaves show holes, windowing or caterpillars are observed', 'Inspect leaves regularly for diamondback moth, cabbage caterpillars and other defoliating pests. Collect and destroy caterpillars or heavily affected plant parts where practical and conserve natural enemies. Use locally approved pest-management measures only when infestation becomes significant.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(148, 'crop_advisory', 108, 'Cauliflower: Clusters of small insects appear on young cauliflower leaves or growing points', 'Monitor cauliflower plants regularly for aphids, particularly on tender leaves and growing points. Remove heavily infested plant parts where practical and encourage beneficial insects. Follow locally recommended integrated pest-management measures if infestation becomes severe.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(149, 'crop_advisory', 109, 'Cauliflower: Yellow or pale patches and fungal growth appear on cauliflower leaves during cool and humid weather', 'Monitor the crop for downy mildew and other leaf diseases, especially during cool, humid and wet conditions. Maintain adequate spacing and field sanitation, avoid prolonged leaf wetness and remove severely affected plant material where appropriate. Use locally approved disease-management measures when necessary.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(150, 'crop_advisory', 110, 'Cauliflower: Cauliflower curd has reached harvest maturity', 'Harvest cauliflower when the curd is firm, compact and has reached the appropriate market size. Avoid delaying harvest because curds may become loose or discoloured. Protect harvested curds from direct sunlight and handle them carefully to maintain freshness and quality.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(151, 'crop_advisory', 111, 'Tomato: Before raising tomato nursery', 'Prepare a fertile, loose and well-drained nursery bed in a location receiving adequate sunlight. Protect the nursery from excessive rainfall and waterlogging. Use clean growing material and healthy seed to produce vigorous seedlings.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(152, 'crop_advisory', 112, 'Tomato: Selecting tomato seed', 'Use clean, healthy and good-quality tomato seed from a reliable source. Prefer varieties suited to the local climate and production conditions. Avoid damaged, discoloured or visibly diseased seed.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(153, 'crop_advisory', 113, 'Tomato: Tomato seedlings are developing in the nursery', 'Maintain adequate moisture without waterlogging and provide good ventilation and sunlight. Avoid excessive crowding and remove weak or diseased seedlings. Harden healthy seedlings before transplanting them into the main field.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(154, 'crop_advisory', 114, 'Tomato: Tomato seedlings are ready for transplanting', 'Transplant healthy, vigorous seedlings into well-prepared, well-drained soil. Maintain spacing appropriate for the variety and provide sufficient room for air circulation and plant growth. Avoid planting in areas prone to water stagnation.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(155, 'crop_advisory', 115, 'Tomato: Tomato crop experiences dry soil or excessive rainfall', 'Maintain uniform soil moisture during vegetative growth, flowering and fruit development. Avoid irregular irrigation and prolonged waterlogging. Apply well-decomposed organic manure or compost and maintain balanced nutrition according to soil and crop requirements.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(156, 'crop_advisory', 116, 'Tomato: Heavy weed growth or diseased plant debris is present in the tomato field', 'Control weeds regularly and remove diseased leaves, fruits and plant debris from the field. Maintain good sanitation around tomato plants to reduce pest and disease pressure. Avoid damaging plant stems and roots during weeding.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(157, 'crop_advisory', 117, 'Tomato: Small holes, feeding damage or caterpillars are observed on tomato fruits', 'Inspect tomato plants regularly for fruit borer damage, particularly during flowering and fruit development. Remove and destroy affected fruits and visible caterpillars where practical. Encourage natural enemies and use locally approved pest-management measures when infestation becomes significant.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(158, 'crop_advisory', 118, 'Tomato: Clusters of small insects are observed on young tomato leaves or shoots', 'Monitor young shoots and the underside of leaves for aphids, whiteflies and other sap-sucking pests. Remove heavily infested plant parts where practical and conserve beneficial insects. If infestation becomes severe, follow locally recommended integrated pest-management practices.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(159, 'crop_advisory', 119, 'Tomato: Dark water-soaked lesions or rapid leaf blighting appear during cool and humid weather', 'Inspect tomato plants frequently during cool, humid and wet conditions for late blight and other fungal diseases. Remove severely affected plant material, improve air circulation and avoid prolonged leaf wetness. Use locally approved disease-management measures when required.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23'),
(160, 'crop_advisory', 120, 'Tomato: Tomato fruits have reached the appropriate maturity stage', 'Harvest tomato fruits at the maturity stage required for the intended market and transport distance. Pick fruits carefully without damaging the plants. Remove cracked, bruised or diseased fruits and keep harvested produce shaded and well ventilated to reduce quality loss.', 'Agriculture Department; ICAR agricultural advisories', 'unchecked', NULL, '2026-12-27 16:05:23');

SELECT setval(pg_get_serial_sequence('vector_embeddings', 'id'), (SELECT max(id) FROM vector_embeddings));

COMMIT;
