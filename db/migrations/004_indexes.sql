-- Partial unique indexes make illegal states STRUCTURALLY impossible, not just
-- check-in-code impossible. Two dispatchers racing for the same van: the second
-- INSERT/UPDATE violates the index and fails cleanly. This is R4 enforced by the DB.

CREATE UNIQUE INDEX IF NOT EXISTS one_active_trip_per_vehicle
  ON trips (vehicle_id) WHERE status = 'DISPATCHED';
CREATE UNIQUE INDEX IF NOT EXISTS one_active_trip_per_driver
  ON trips (driver_id)  WHERE status = 'DISPATCHED';
CREATE UNIQUE INDEX IF NOT EXISTS one_open_maintenance_per_vehicle
  ON maintenance_logs (vehicle_id) WHERE status IN ('SCHEDULED','IN_PROGRESS');

CREATE INDEX IF NOT EXISTS idx_vehicles_status ON vehicles(status);
CREATE INDEX IF NOT EXISTS idx_drivers_status  ON drivers(status);
CREATE INDEX IF NOT EXISTS idx_trips_status    ON trips(status);
CREATE INDEX IF NOT EXISTS idx_fuel_vehicle    ON fuel_logs(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_maint_vehicle   ON maintenance_logs(vehicle_id);
