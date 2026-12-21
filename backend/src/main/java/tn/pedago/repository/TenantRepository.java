package tn.pedago.repository;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.Tenant;

public interface TenantRepository extends JpaRepository<Tenant, UUID> {}
