package com.urbansecurity.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "incident_types")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class IncidentType {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, unique = true, length = 50)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "default_agencies", length = 1000)
    private String defaultAgencies;
}
