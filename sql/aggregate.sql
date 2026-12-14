-- One point per municipality, independent of the interactive filter.
WITH locations AS (
    SELECT state, city, round(median(lat),4) AS lat, round(median(lon),4) AS lon
    FROM events
    WHERE lat BETWEEN -34 AND 6 AND lon BETWEEN -74 AND -32
    GROUP BY state, city
), totals AS (
    SELECT year(day) AS year, month(day) AS month, hour, state, road, city, cause,
           count(*)::INTEGER AS crashes, sum(deaths)::INTEGER AS deaths,
           sum(injured)::INTEGER AS injured, sum(serious)::INTEGER AS serious
    FROM events
    GROUP BY ALL
)
SELECT t.*, l.lat, l.lon FROM totals t LEFT JOIN locations l USING(state,city)
ORDER BY year, state, road, city, cause, month, hour;
