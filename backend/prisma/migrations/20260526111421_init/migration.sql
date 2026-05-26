-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120),
    "email" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "decks" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "anki_deck_id" BIGINT NOT NULL,
    "anki_model_id" BIGINT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "decks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cards" (
    "id" UUID NOT NULL,
    "scryfall_id" UUID NOT NULL,
    "oracle_id" UUID,
    "name" VARCHAR(255) NOT NULL,
    "lang" VARCHAR(10),
    "layout" VARCHAR(50),
    "type_line" TEXT,
    "mana_cost" VARCHAR(80),
    "cmc" DECIMAL(6,2),
    "oracle_text" TEXT,
    "colors" JSONB,
    "color_identity" JSONB,
    "set_code" VARCHAR(20),
    "collector_number" VARCHAR(40),
    "rarity" VARCHAR(30),
    "scryfall_uri" TEXT,
    "uri" TEXT,
    "image_small" TEXT,
    "image_normal" TEXT,
    "image_large" TEXT,
    "image_png" TEXT,
    "image_art_crop" TEXT,
    "image_border_crop" TEXT,
    "raw_scryfall_json" JSONB NOT NULL,
    "last_synced_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "card_faces" (
    "id" UUID NOT NULL,
    "card_id" UUID NOT NULL,
    "face_index" INTEGER NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "mana_cost" VARCHAR(80),
    "type_line" TEXT,
    "oracle_text" TEXT,
    "colors" JSONB,
    "power" VARCHAR(20),
    "toughness" VARCHAR(20),
    "loyalty" VARCHAR(20),
    "image_small" TEXT,
    "image_normal" TEXT,
    "image_large" TEXT,
    "image_png" TEXT,
    "image_art_crop" TEXT,
    "image_border_crop" TEXT,
    "raw_face_json" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "card_faces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deck_cards" (
    "id" UUID NOT NULL,
    "deck_id" UUID NOT NULL,
    "card_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "board_section" VARCHAR(30) NOT NULL DEFAULT 'mainboard',
    "input_order" INTEGER,
    "original_input_name" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deck_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anki_notes" (
    "id" UUID NOT NULL,
    "deck_id" UUID NOT NULL,
    "card_id" UUID NOT NULL,
    "anki_guid" VARCHAR(255) NOT NULL,
    "front_card_name" TEXT NOT NULL,
    "front_art_html" TEXT NOT NULL,
    "back_full_card_html" TEXT NOT NULL,
    "tags" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "anki_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anki_media_files" (
    "id" UUID NOT NULL,
    "card_id" UUID NOT NULL,
    "card_face_id" UUID,
    "media_kind" VARCHAR(40) NOT NULL,
    "source_url" TEXT NOT NULL,
    "filename" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(80),
    "file_size_bytes" BIGINT,
    "sha256" VARCHAR(64),
    "downloaded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anki_media_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deck_versions" (
    "id" UUID NOT NULL,
    "deck_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "change_summary" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deck_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anki_exports" (
    "id" UUID NOT NULL,
    "deck_id" UUID NOT NULL,
    "deck_version_id" UUID,
    "status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "apkg_filename" VARCHAR(255),
    "apkg_file_path" TEXT,
    "error_message" TEXT,
    "generated_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "anki_exports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "decks_anki_deck_id_key" ON "decks"("anki_deck_id");

-- CreateIndex
CREATE UNIQUE INDEX "cards_scryfall_id_key" ON "cards"("scryfall_id");

-- CreateIndex
CREATE UNIQUE INDEX "card_faces_card_id_face_index_key" ON "card_faces"("card_id", "face_index");

-- CreateIndex
CREATE UNIQUE INDEX "deck_cards_deck_id_card_id_board_section_key" ON "deck_cards"("deck_id", "card_id", "board_section");

-- CreateIndex
CREATE UNIQUE INDEX "anki_notes_anki_guid_key" ON "anki_notes"("anki_guid");

-- CreateIndex
CREATE UNIQUE INDEX "anki_notes_deck_id_card_id_key" ON "anki_notes"("deck_id", "card_id");

-- CreateIndex
CREATE UNIQUE INDEX "anki_media_files_filename_key" ON "anki_media_files"("filename");

-- CreateIndex
CREATE UNIQUE INDEX "deck_versions_deck_id_version_number_key" ON "deck_versions"("deck_id", "version_number");

-- AddForeignKey
ALTER TABLE "decks" ADD CONSTRAINT "decks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_faces" ADD CONSTRAINT "card_faces_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deck_cards" ADD CONSTRAINT "deck_cards_deck_id_fkey" FOREIGN KEY ("deck_id") REFERENCES "decks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deck_cards" ADD CONSTRAINT "deck_cards_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anki_notes" ADD CONSTRAINT "anki_notes_deck_id_fkey" FOREIGN KEY ("deck_id") REFERENCES "decks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anki_notes" ADD CONSTRAINT "anki_notes_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anki_media_files" ADD CONSTRAINT "anki_media_files_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anki_media_files" ADD CONSTRAINT "anki_media_files_card_face_id_fkey" FOREIGN KEY ("card_face_id") REFERENCES "card_faces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deck_versions" ADD CONSTRAINT "deck_versions_deck_id_fkey" FOREIGN KEY ("deck_id") REFERENCES "decks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anki_exports" ADD CONSTRAINT "anki_exports_deck_id_fkey" FOREIGN KEY ("deck_id") REFERENCES "decks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anki_exports" ADD CONSTRAINT "anki_exports_deck_version_id_fkey" FOREIGN KEY ("deck_version_id") REFERENCES "deck_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
