# ============================================================================
# EXPORTACIÓ DE DADES A JSON PER UTILITZAR AMB D3.JS
# ============================================================================

library(tidyverse)
library(jsonlite)

# VECTOR DE PAISOS PRINCIPALS
top_countries <- c("PRT","GBR","FRA","ESP","DEU","ITA","IRL","BEL","NLD","USA")

# ----------------------------------------------------------------------------
# SANKEY DIAGRAM
# ----------------------------------------------------------------------------

# Pas 1: Origin -> Hotel
sankey_origin_hotel <- x %>%
  mutate(origin = ifelse(country == "PRT", "Portugal", "International")) %>%
  group_by(origin, hotel) %>%
  summarise(value = n(), .groups = "drop") %>%
  rename(source = origin, target = hotel)

# Pas 2: Hotel -> Status
sankey_hotel_status <- x %>%
  mutate(status = ifelse(is_canceled == "1", "Canceled", "Confirmed")) %>%
  group_by(hotel, status) %>%
  summarise(value = n(), .groups = "drop") %>%
  rename(source = hotel, target = status)

# Combinar fluxos
sankey_links <- bind_rows(sankey_origin_hotel, sankey_hotel_status)

# Nodes únics
sankey_nodes <- data.frame(
  name = unique(c(sankey_links$source, sankey_links$target))
)

# Objete JSON
sankey_data <- list(
  nodes = sankey_nodes,
  links = sankey_links
)

write_json(sankey_data, "data_sankey_cancelacions.json", pretty = TRUE)
cat("Sankey data exported: data_sankey_cancelacions.json\n")


# ----------------------------------------------------------------------------
# TREEMAP
# ----------------------------------------------------------------------------

treemap_data <- x %>%
  mutate(
    country = as.character(country),
    status = ifelse(is_canceled == "1", "Canceled", "Confirmed"),
    country_clean = ifelse(country %in% top_countries, country, "Others")
  ) %>%
  group_by(hotel, country_clean, status) %>%
  summarise(
    value = n(),
    avg_adr = mean(adr, na.rm = TRUE),
    .groups = "drop"
  ) %>%
  rename(country = country_clean)

# Taxes de cancelació
treemap_cancel_rates <- x %>%
  mutate(
    country = as.character(country),
    country_clean = ifelse(country %in% top_countries, country, "Others")) %>%
  group_by(hotel, country_clean) %>%
  summarise(
    cancel_rate = mean(is_canceled == "1") * 100,
    .groups = "drop"
  ) %>%
  rename(country = country_clean)

# Afegir taxes
treemap_data <- treemap_data %>%
  left_join(treemap_cancel_rates, by = c("hotel", "country"))

write_json(treemap_data, "data_treemap_cancelacions.json", pretty = TRUE)
cat("Treemap data exported: data_treemap_cancelacions.json\n")


# ----------------------------------------------------------------------------
# BUBBLE MATRIX
# ----------------------------------------------------------------------------

bubble_data <- x %>%
  mutate(
    country_clean = ifelse(country %in% top_countries, as.character(country), "Others"),
    stay_total = stays_in_week_nights + stays_in_weekend_nights
  ) %>%
  group_by(country_clean, hotel) %>%
  summarise(
    bookings = n(),
    canceled = sum(is_canceled == "1"),
    cancel_rate = mean(is_canceled == "1") * 100,
    total_revenue = sum(adr * stay_total, na.rm = TRUE),
    avg_adr = mean(adr, na.rm = TRUE),
    avg_stay = mean(stay_total, na.rm = TRUE),
    .groups = "drop"
  ) %>%
  rename(country = country_clean) %>%
  mutate(
    country_name = case_when(
      country == "PRT" ~ "Portugal",
      country == "GBR" ~ "Great Britain",
      country == "FRA" ~ "France",
      country == "ESP" ~ "Spain",
      country == "DEU" ~ "Germany",
      country == "ITA" ~ "Italy",
      country == "IRL" ~ "Ireland",
      country == "BEL" ~ "Belgium",
      country == "NLD" ~ "Netherlands",
      country == "USA" ~ "United States",
      TRUE ~ "Others"
    )
  )

write_json(bubble_data, "data_bubble_cancelacions.json", pretty = TRUE)
cat("Bubble data exported: data_bubble_cancelacions.json\n")


# ----------------------------------------------------------------------------
# SUNBURST
# ----------------------------------------------------------------------------

sunburst_data <- x %>%
  mutate(
    origin = ifelse(country == "PRT", "Portugal", "International"),
    status = ifelse(is_canceled == "1", "Canceled", "Confirmed"),
    month = if (inherits(day, "Date")) format(day, "%B") else NA,
    country_clean = ifelse(country %in% top_countries[1:7], as.character(country), "Others")
  ) %>%
  group_by(origin, hotel, country_clean, status) %>%
  summarise(
    value = n(),
    avg_adr = mean(adr, na.rm = TRUE),
    .groups = "drop"
  ) %>%
  rename(country = country_clean) %>%
  mutate(
    country_name = case_when(
      country == "PRT" ~ "Portugal",
      country == "GBR" ~ "Great Britain",
      country == "FRA" ~ "France",
      country == "ESP" ~ "Spain",
      country == "DEU" ~ "Germany",
      country == "ITA" ~ "Italy",
      country == "IRL" ~ "Ireland",
      TRUE ~ "Others"
    )
  )

write_json(sunburst_data, "data_sunburst_cancelacions.json", pretty = TRUE)
cat("Sunburst data exported: data_sunburst_cancelacions.json\n")


# ----------------------------------------------------------------------------
# Indicadors clau
# ----------------------------------------------------------------------------

kpis <- list(
  total_bookings = nrow(x),
  total_canceled = sum(x$is_canceled == "1"),
  cancel_rate_global = mean(x$is_canceled == "1") * 100,
  cancel_rate_portugal = mean(x$is_canceled[x$country == "PRT"] == "1") * 100,
  cancel_rate_international = mean(x$is_canceled[x$country != "PRT"] == "1") * 100,
  cancel_rate_city = mean(x$is_canceled[x$hotel == "City Hotel"] == "1") * 100,
  cancel_rate_resort = mean(x$is_canceled[x$hotel == "Resort Hotel"] == "1") * 100,
  revenue_lost = sum(
    x$adr[x$is_canceled == "1"] *
      (x$stays_in_week_nights[x$is_canceled == "1"] +
         x$stays_in_weekend_nights[x$is_canceled == "1"]),
    na.rm = TRUE
  )
)

write_json(kpis, "data_kpis.json", pretty = TRUE, auto_unbox = TRUE)
cat("KPIs exported: data_kpis.json\n")


# ----------------------------------------------------------------------------
# RESUM
# ----------------------------------------------------------------------------

cat("\n=== SUMMARY ===\n")
cat("1. data_sankey_cancelacions.json\n")
cat("2. data_treemap_cancelacions.json\n")
cat("3. data_bubble_cancelacions.json\n")
cat("4. data_sunburst_cancelacions.json\n")
cat("5. data_kpis.json\n")
cat("\njson files saved.\n")
